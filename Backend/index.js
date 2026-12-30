const db = require('./database');
const morgan=require('morgan');
const express=require('express');
const router=require('express-promise-router')();
const cors=require('cors');
var bcrypt = require('bcryptjs');
const { createToken,requireCustomer,requireShop,requireLogin } = require('./auth');
const { UPLOAD_DIR,readImage,withImage } = require('./images');



router.use(express.urlencoded({ extended: true }));

function db_query(query,params) {
    return db.query(query,params);
}

// Columns that are safe to send to the browser (no password hashes).
const CUSTOMER_COLUMNS='phone_number,e_mail,gender,birtday,name,balance,image';
const SHOP_COLUMNS='name,phone_number,e_mail,address,license_no,image';

// Turn a database error into a response: messages raised by our own SQL
// functions are shown to the user, everything else stays in the server log.
function sendDbError(res,error,text) {
  console.error(text, error);
  if(error.code==='P0001' || error.code==='BAD_IMAGE') return res.status(400).send(error.message);
  if(error.code==='23505') return res.status(409).send('Already exists.');
  return res.status(500).send(text);
}

// "Rs.1199" -> 1199
function priceNumber(price) {
  const match=String(price ?? '').match(/\d+(\.\d+)?/);
  return match ? Number(match[0]) : NaN;
}

// The shop form sends a percentage; the table stores it as "(48% OFF)"
// together with the price after the discount.
function applyDiscount(price,percent) {
  return {
    discount: percent>0 ? `(${percent}% OFF)` : '',
    discounted_price: String(Math.floor(price*(100-percent)/100)),
  };
}

function validPercent(discount) {
  const percent=Number(discount);
  return percent>=0 && percent<100;
}

// [{ key: 'men clothing', value: [{ id, name: parent id, cat: 'tshirts' }] }]
async function getCategories() {
  const rows=await db_query(`select p.sub_category as parent,c.sub_id,c.category,c.sub_category
    from category c join category p on c.category=p.sub_id order by p.sub_id,c.sub_id`,[]);
  const groups=new Map();
  for(const row of rows){
    if(!groups.has(row.parent)) groups.set(row.parent,[]);
    groups.get(row.parent).push({id:row.sub_id,name:row.category,cat:row.sub_category});
  }
  return [...groups].map(([key,value])=>({key,value}));
}

// Who the token belongs to, so the browser can restore the login after a refresh.
router.get('/me', requireLogin, async (req, res) => {
  const { role,id } = req.user;
  const query=role==='customer'
    ? `select ${CUSTOMER_COLUMNS} from customer where phone_number=$1`
    : `select ${SHOP_COLUMNS} from shop where license_no=$1`;
  try {
    const user=await db.oneOrNone(query,[id]);
    if(!user) return res.status(401).send('Please log in again.');
    res.status(200).send({ role, user });
  } catch (error) {
    sendDbError(res,error,'Error loading the account from the database.');
  }
});

router.get('/products',async(req,res)=>{
  const query="SELECT * FROM product";
  const params=[];
  const result=await db_query(query,params);
  res.status(200).json(result);
});


router.post('/customerSignUp', readImage, async (req, res) => {
  const { name,phone_number,password,e_mail,birthday } = req.body;
  if(!name || !password || !/^\d{11}$/.test(phone_number)){
    return res.status(400).send('Name, password and an 11 digit phone number are required.');
  }
  try{
    const hash = await bcrypt.hash(password,12);
    await withImage(req.file,(image)=>db.tx(async (t)=>{
      await t.none("CALL customer_signup($1,$2,$3,$4,$5)",[name,phone_number,hash,e_mail || null,birthday || null]);
      if(image) await t.none("UPDATE customer SET image=$2 WHERE phone_number=$1",[phone_number,image]);
    }));
    res.status(200).send('Signup successful');
  }
  catch(error){
    sendDbError(res,error,'Error adding row to the database.');
  }
});

router.post('/shopSignUp', readImage, async (req, res) => {
  const { name,phone_number,license_no,password,address } = req.body;
  if(!name || !license_no || !password || !/^\d{11}$/.test(phone_number)){
    return res.status(400).send('Name, license number, password and an 11 digit phone number are required.');
  }
  try{
    const hash = await bcrypt.hash(password,12);
    await withImage(req.file,(image)=>db.tx(async (t)=>{
      await t.none("CALL shop_signup($1,$2,$3,$4,$5)",[name,phone_number,license_no,hash,address || null]);
      if(image) await t.none("UPDATE shop SET image=$2 WHERE license_no=$1",[license_no,image]);
    }));
    const shop=await db_query(`select ${SHOP_COLUMNS} from shop where license_no=$1`,[license_no]);
    await db_query("insert into admin_log values($1,$2)",[name,"procedure:shop_signup"]);
    res.status(200).send({ token: createToken('shop',license_no), user: shop[0] });
  }
  catch(error){
    sendDbError(res,error,'Error adding row to the database.');
  }
});


router.post('/customerinfo', requireCustomer,async(req,res)=>{
      const phone_number=req.user.id;
      const query="insert into customer (name) values($1)";
      const values=[phone_number];
      try{
        const result=await db_query(query,values);
        res.status(200).send('Row added successfully!');
      }
      catch(error){
        console.error('Error adding row:', error);
        res.status(500).send('Error adding row to the database.');
      }
})

router.post('/shoplogin', async (req, res) => {
  const { license_no,password } = req.body;
  try {
    const [{ hash_password }] = await db_query('SELECT get_hashed_password($1) as hash_password',[license_no]);
    if(!password || !hash_password || !(await bcrypt.compare(password,hash_password))){
      return res.status(401).send('Wrong license number or password.');
    }
    const shop=await db_query(`select ${SHOP_COLUMNS} from shop where license_no=$1`,[license_no]);
    await db_query("insert into admin_log values($1,$2)",[shop[0].name,"procedure:shop_login"]);
    res.status(200).send({ token: createToken('shop',license_no), user: shop[0] });
  } catch (error) {
    sendDbError(res,error,'Error logging in to the database.');
  }
});


router.post('/customerlogin', async (req, res) => {
  const { phone_number,password } = req.body;
  try {
    const [{ result: hash }] = await db_query('select log_in($1) as result',[phone_number]);
    if(!password || !hash || !(await bcrypt.compare(password,hash))){
      return res.status(401).send('Wrong phone number or password.');
    }
    const user=await db_query(`select ${CUSTOMER_COLUMNS} from customer where phone_number=$1`,[phone_number]);
    await db_query("insert into admin_log values($1,$2)",[user[0].name,"function:customer_login"]);
    res.status(200).send({ token: createToken('customer',phone_number), user: user[0] });
  } catch (error) {
    sendDbError(res,error,'Error logging in to the database.');
  }
});



router.post('/shop/product_update', requireShop, async (req, res) => {
  const { product_id,availability,discount } = req.body;
  const license_no=req.user.id;
  const isEmpty=(value)=>value===undefined || value===null || value==='';
  if(isEmpty(availability) && isEmpty(discount)){
    return res.status(400).send('Nothing to be updated');
  }
  if(!isEmpty(discount) && !validPercent(discount)){
    return res.status(400).send('Discount must be a percentage from 0 to 99.');
  }
  try {
    const found=await db.oneOrNone(
      'select p.price from discount d join product p on p.id=d.product_id where d.product_id=$1 and d.shop_license=$2',
      [product_id,license_no]);
    if(!found){
      return res.status(404).send('Product not found in this shop.');
    }
    await db.tx(async (t)=>{
      if(!isEmpty(availability)){
        await t.none('UPDATE discount SET availability=$3 WHERE product_id=$1 and shop_license=$2',
          [product_id,license_no,String(availability)]);
      }
      if(!isEmpty(discount)){
        const d=applyDiscount(priceNumber(found.price),Number(discount));
        await t.none('UPDATE discount SET discount=$3,discounted_price=$4 WHERE product_id=$1 and shop_license=$2',
          [product_id,license_no,d.discount,d.discounted_price]);
      }
    });
    res.status(200).send('Row updated successfully!');
  } catch (error) {
    sendDbError(res,error,'Error updating row to the database.');
  }
});




router.get('/shop/add_product_page',async (req,res)=>{
  try{
    res.status(200).json(await getCategories());
  }catch(error){
    sendDbError(res,error,'Error loading categories from the database.');
  }
});

router.post('/shop/add_product', requireShop, readImage, async (req, res) => {
  const { product_name,brand_name,price,availability,discount,sub_id } = req.body;
  const license_no=req.user.id;
  const amount=priceNumber(price);
  const percent=discount || 0;
  if(!product_name || !sub_id || !(amount>0) || !validPercent(percent)){
    return res.status(400).send('Product name, subcategory, price and a discount from 0 to 99 are required.');
  }
  const d=applyDiscount(amount,Number(percent));
  try{
    const product_id=await withImage(req.file,(image)=>db.tx(async (t)=>{
      const { id }=await t.one('select count_product() as id');
      await t.none('INSERT INTO product (product_name,brand_name,id,price,image) VALUES ($1,$2,$3,$4,$5)',
        [product_name,brand_name,String(id),`Rs.${amount}`,image]);
      await t.none('INSERT INTO discount (product_id,shop_license,availability,discount,discounted_price) VALUES ($1,$2,$3,$4,$5)',
        [String(id),license_no,String(availability || 'true'),d.discount,d.discounted_price]);
      await t.none('INSERT INTO product_category (s_id,product_id) VALUES ($1,$2)',[sub_id,String(id)]);
      return String(id);
    }));
    res.status(200).send({ product_id });
  }
  catch(error) {
    sendDbError(res,error,'Error adding product to the database.');
  }
});


router.post('/shop_show_products', requireShop,async(req,res)=>{
  const license_No=req.user.id;
  const query="select d.discount,d.discounted_price,d.availability,p.product_name,p.brand_name,p.price,p.id,p.image from (select * from shop  where license_no=$1) s join discount d on s.license_no=d.shop_license join product p on d.product_id=p.id";
  const values = [license_No];
  try{
    const result=await db_query(query,values);
    res.status(200).send(result);
  }
  catch(error){
    console.error('Error showing products', error);
    res.status(500).send('Error showing products from the database.');
  }
})


router.post('/shop/signout', requireShop, async (req, res) => {
  //const temp=(req.body);
  const license_no=req.user.id;

  // Update the row in the database
  const deleteQuery = 'DELETE FROM SHOP WHERE license_no = $1';
  const deleteQuery2 = 'DELETE FROM DISCOUNT WHERE license_no = $1';
  const values = [license_no];
  try {
    const result = await db.query(deleteQuery, values);
    const res=await db.query(deleteQuery2,values);
    res.status(200).send('Row deleted successfully!');
  } catch (error) {
    console.error('Error deleting row:', error);
    res.status(500).send('Error deleting row from the database.');
  }
});


router.post('/shop_delete_product', requireShop, async (req, res) => {
    const { product_id } = req.body;
    const shop_license=req.user.id;
    try{
      await db.tx(async (t)=>{
        // Take it out of open carts too, it can no longer be bought.
        await t.none('DELETE FROM cart_product WHERE product_id=$1 and license=$2',[product_id,shop_license]);
        await t.none('DELETE FROM discount WHERE product_id=$1 and shop_license=$2',[product_id,shop_license]);
      });
      res.status(200).send('Row deleted successfully!');
    }
    catch(error){
      sendDbError(res,error,'Error deleting row from the database.');
    }
});


router.get('/',async(req,res)=>{
  try{
    res.status(200).json(await getCategories());
  }catch(error){
    sendDbError(res,error,'Error loading categories from the database.');
  }
});


//router.post('shop/show_products',async(req,res)=>{

router.get('/productsundersubcategory',async(req,res)=>{

});

// The biggest discount of every subcategory, best first.
router.get('/deals',async(req,res)=>{
  const query=`select * from (
      select p.*,d.*,
        1-d.discounted_price::numeric/nullif(substring(p.price from '[0-9]+')::numeric,0) as saving,
        row_number() over (partition by pc.s_id
          order by d.discounted_price::numeric/nullif(substring(p.price from '[0-9]+')::numeric,0),p.id) as place
      from product p join discount d on d.product_id=p.id join product_category pc on pc.product_id=p.id
      where d.availability) best
    where place=1 and saving>0 order by saving desc limit 48`;
  try{
    res.status(200).json(await db_query(query,[]));
  }
  catch(error){
    sendDbError(res,error,'Error loading deals from the database.');
  }
});

router.post('/productsundersubcategory',async(req,res)=>{
  // Names such as "casual shoes" exist under several categories, so use the id.
  // The id of a main category returns the products of all its subcategories.
  const {sub_id}=req.body;
  const query="select p.*,d.* from product_category pc join product p on pc.product_id=p.id join discount d on d.product_id=p.id where pc.s_id in (select sub_id from category where sub_id=$1 or category=$1)";
  try{
    res.status(200).json(await db_query(query,[sub_id]));
  }
  catch(error){
    sendDbError(res,error,'Error loading products from the database.');
  }
});



router.post('/product_info',async(req,res)=>{
  const {product_id,shop_license}=req.body;
  const query="select * from (select * from discount where product_id=$1 and shop_license=$2) d join product on d.product_id=product.id";
  const params=[product_id,shop_license];
  try {
    const result = await db.query(query, params);
    res.status(200).send('Row deleted successfully!');
  } catch (error) {
    console.error('Error deleting row:', error);
    res.status(500).send('Error deleting row from the database.');
  }
});

router.post('/searchbar',async(req,res)=>{
  const text="%"+String(req.body.text ?? '').toUpperCase()+"%";
  const query="select p.*,d.*,s.name as shop_name from product p join discount d on d.product_id=p.id join shop s on s.license_no=d.shop_license where upper(p.product_name) like $1";
  try{
    res.status(200).json(await db_query(query,[text]));
  }
  catch(error){
    sendDbError(res,error,'Error searching the database.');
  }
});


router.post('/order', requireCustomer,async(req,res)=>{
  const {products}=req.body;
  const customer_phone=req.user.id;
  
  //const query="Insert into cart_customer (customer_phone) values($1)";
  try {
    const query="Insert into cart_customer (customer_phone,id) values($1,$2)";
    let cart_id_num=await db.query("select count_cust()",[]);
    cart_id_num=cart_id_num[0].count_cust;
    const params=[customer_phone,cart_id_num];
    const result = await db.query(query, params);
    let pro=[];
    for(let product of products){
      const values=[cart_id_num,product.product_id,product.license,product.quantity];
      const query="insert into cart_product (id,product_id,license,quantity) values($1,$2,$3,$4)";
      try{
        const result=await db.query(query,values);
      }catch(error){
        pro.push(product.product_id);
        console.error('Error inserting row:', error);
      }
    }
    if(pro.length>0){
      res.status(200).send(pro);
    }
    else{
      
      res.status(200).send();
    }
  } catch (error) {
    console.error('Order Not placed', error);
    res.status(500).send('Order not placed.');
  }
});


router.post('/make_review', requireCustomer,async(req,res)=>{
  const customer_phone=req.user.id;
  const {shop_license,product_id,opinion,rating}=req.body;
  if(!(rating>=1 && rating<=5)){
    return res.status(400).send('Rating must be from 1 to 5.');
  }
  const query="insert into product_review (customer_phone,shop_license,product_id,opinion,rating) values($1,$2,$3,$4,$5)";
  try {
    await db_query(query,[customer_phone,shop_license,product_id,opinion,rating]);
    res.status(200).send('Review added');
  } catch (error) {
    sendDbError(res,error,'Error adding review to the database.');
  }
});

router.post('/show_reviews',async(req,res)=>{
  const {product_id,shop_license}=req.body;
  const values=[product_id,shop_license];
  const query="select c.name,r.opinion,r.rating from product_review r join customer c on c.phone_number=r.customer_phone where product_id=$1 and shop_license=$2";
  try {
    const result = await db.query(query, values);
    res.status(200).send(result);
  } catch (error) {
    console.error('Error deleting row:', error);
    res.status(500).send('Error deleting row from the database.');
  }
});

router.post('/show_orders', requireShop,async(req,res)=>{
  const shop_license=req.user.id;
  const values=[shop_license];
  //const query='SELECT ccu.id cid,c.phone_number number,c.name,p.product_name product,p.id,p.brand_name,p.price,cpr.quantity FROM cart_customer ccu JOIN cart_product cpr on ccu.id=cpr.id join customer c on ccu.customer_phone=c.phone_number join product p on p.id=cpr.product_id WHERE cpr.license=$1';
  const qu='select o.id,o.product_id,o.quantity,o.license,o.time,p.product_name,p.brand_name,p.price,p.image from order_table o join product p on o.product_id=p.id where license=$1';
  try {
    const result = await db.query(qu, values);
    res.status(200).send(result);
  } catch (error) {
    console.error('Error showing orders', error);
    res.status(500).send('Error showing orders from the database.');
  }
});


async function getCartId(customer_phone) {
  const cart=await db.oneOrNone('select min(id) as id from cart_customer where customer_phone=$1',[customer_phone]);
  return cart.id;
}

router.post('/add_to_cart', requireCustomer,async(req,res)=>{
  const {products}=req.body;
  const customer_phone=req.user.id;
  if(!Array.isArray(products) || products.length===0 || !products.every((p)=>Number.isInteger(p.quantity) && p.quantity>0)){
    return res.status(400).send('Products with a quantity of at least 1 are required.');
  }
  try{
    const id=await getCartId(customer_phone);
    if(id===null) return res.status(404).send('Customer not found.');
    const query=`insert into cart_product (id,product_id,license,quantity) values($1,$2,$3,$4)
      on conflict (id,product_id,license) do update set quantity=cart_product.quantity+excluded.quantity`;
    await db.tx(async (t)=>{
      for(const p of products){
        await t.none(query,[id,p.product_id,p.license,p.quantity]);
      }
    });
    res.status(200).send('Order added to cart');
  }catch(error){
    sendDbError(res,error,'Error adding to cart.');
  }
});

router.post('/update_cart', requireCustomer,async(req,res)=>{
  const customer_phone=req.user.id;
  const {product_id,license,quantity}=req.body;
  if(!Number.isInteger(quantity) || quantity<1){
    return res.status(400).send('Quantity must be at least 1.');
  }
  try{
    const id=await getCartId(customer_phone);
    await db.none('update cart_product set quantity=$4 where id=$1 and product_id=$2 and license=$3',[id,product_id,license,quantity]);
    res.status(200).send('Cart updated');
  }catch(error){
    sendDbError(res,error,'Error updating cart.');
  }
});

router.post('/remove_from_cart', requireCustomer,async(req,res)=>{
  const customer_phone=req.user.id;
  const {product_id,license}=req.body;
  try{
    const id=await getCartId(customer_phone);
    await db.none('delete from cart_product where id=$1 and product_id=$2 and license=$3',[id,product_id,license]);
    res.status(200).send('Removed from cart');
  }catch(error){
    sendDbError(res,error,'Error removing from cart.');
  }
});

router.post('/show_cart', requireCustomer,async(req,res)=>{
  const customer_phone=req.user.id;
  const query=`select p.*,d.*,cp.* from cart_product cp join product p on cp.product_id=p.id
    join discount d on cp.product_id=d.product_id and cp.license=d.shop_license
    where cp.id=$1 order by cp.time,cp.product_id`;
  try{
    res.status(200).send(await db_query(query,[await getCartId(customer_phone)]));
  }
  catch(error){
    sendDbError(res,error,'Error showing cart from the database.');
  }
});


router.post('/confirm_order', requireCustomer,async(req,res)=>{
  const customer_phone=req.user.id;
  const {billing_address}=req.body;
  try{
    const balance=await db.tx(async (t)=>{
      // Lock the cart so it cannot change or be ordered twice while we pay.
      const cart=await t.oneOrNone('select id from cart_customer where customer_phone=$1 order by id limit 1 for update',[customer_phone]);
      const { sum }=await t.one('select cust_price_sum($1) as sum',[customer_phone]);
      await t.none('call balance_deduct($1,$2)',[sum,cart && cart.id]);
      // The after_payment trigger moves the cart into order_table.
      await t.none("insert into payment (amount,billing_address,c_phone,transaction_status) values($1,$2,$3,'paid')",
        [sum,billing_address,customer_phone]);
      const customer=await t.one('select balance from customer where phone_number=$1',[customer_phone]);
      return customer.balance;
    });
    res.status(200).send({ balance });
  }
  catch(error){
    sendDbError(res,error,'Error confirming order from the database.');
  }
});

router.post('/checkout', requireCustomer,async(req,res)=>{
  const customer_phone=req.user.id;
  try{
    const { sum }=await db.one('select cust_price_sum($1) as sum',[customer_phone]);
    res.status(200).send({ total: Number(sum) });
  }
  catch(error){
    sendDbError(res,error,'Error confirming order from the database.');
  }
});


router.post('/shop_confirmation', requireShop,async(req,res)=>{
  const shop_license=req.user.id;
  const {products}=req.body;
  if(!Array.isArray(products) || products.length===0){
    return res.status(400).send('No orders selected.');
  }
  // Move the order to the history in one statement, so it cannot get lost.
  const query=`with done as (
      delete from order_table where id=$1 and product_id=$2 and license=$3 returning id,product_id,quantity,time,license)
    insert into history (id,product_id,quantity,time,license) select * from done`;
  try{
    await db.tx(async (t)=>{
      for(const p of products){
        await t.none(query,[p.id,p.product_id,shop_license]);
      }
    });
    res.status(200).send('Orders confirmed');
  }catch(error){
    sendDbError(res,error,'Error confirming order from the database.');
  }
});

router.post('/show_order_history', requireCustomer,async(req,res)=>{
  const customer_phone=req.user.id;
  const query='select * from history h join product p on h.product_id=p.id where h.id=(select id from cart_customer where customer_phone=$1)';
  const val=[customer_phone];
  try{
    const result=await db.query(query,val);
    res.status(200).send(result);
  }catch(error){
    console.error('Error showing history', error);
    res.status(500).send('Error showing history from the database.');
  }
});

router.post('/show_payment_history', requireCustomer,async(req,res)=>{ 
  const customer_phone=req.user.id;
  const query='select * from payment where c_phone=$1 order by time desc';
  const val=[customer_phone];
  try{
    const result=await db.query(query,val);
    res.status(200).send(result);
  }catch(error){
    console.error('Error showing history', error);
    res.status(500).send('Error showing history from the database.');
  }
});



const app=express();
app.use(express.json());
app.use(cors());
app.options('*',cors());
app.use(morgan('dev'));
app.use('/uploads',express.static(UPLOAD_DIR,{ index:false }));
app.use(router);


const PORT=process.env.PORT || 3000;
app.listen(PORT,()=>{
  console.log(`Server is listening on port ${PORT}`);
});

