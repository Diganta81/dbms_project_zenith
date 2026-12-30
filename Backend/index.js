const db = require('./database');
const morgan=require('morgan');
const express=require('express');
const router=require('express-promise-router')();
const exp = require('express');
const cors=require('cors');
const bodyParser = require('body-parser');
const { as } = require('pg-promise');
var bcrypt = require('bcryptjs');
const { v4: uuidv4, validate: uuidValidate, parse: uuidParse } = require('uuid');



router.use(express.urlencoded({ extended: true }));

async function db_query(query,params) {
    let res=await db.query(query,params)
    .then((result) => {
       console.log(":Checking result in db_quesry");
       //console.log( result);
       return result;
    });
    console.log("Checkiing response");
    //console.log(res);
    return res;
}

// Columns that are safe to send to the browser (no password hashes).
const CUSTOMER_COLUMNS='phone_number,e_mail,gender,birtday,name,balance';
const SHOP_COLUMNS='name,phone_number,e_mail,address,license_no';

// Turn a database error into a response: messages raised by our own SQL
// functions are shown to the user, everything else stays in the server log.
function sendDbError(res,error,text) {
  console.error(text, error);
  if(error.code==='P0001') return res.status(400).send(error.message);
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

router.get('/products',async(req,res)=>{
  const query="SELECT * FROM product";
  const params=[];
  const result=await db_query(query,params);
  console.log("we are here");
  console.log(result);
  res.status(200).json(result);
});


router.post('/customerSignUp', async (req, res) => {
  const { name,phone_number,password,e_mail,birthday } = req.body;
  if(!name || !password || !/^\d{11}$/.test(phone_number)){
    return res.status(400).send('Name, password and an 11 digit phone number are required.');
  }
  try{
    const hash = await bcrypt.hash(password,12);
    await db_query("CALL customer_signup($1,$2,$3,$4,$5)",[name,phone_number,hash,e_mail || null,birthday || null]);
    res.status(200).send('Signup successful');
  }
  catch(error){
    sendDbError(res,error,'Error adding row to the database.');
  }
});

router.post('/shopSignUp', async (req, res) => {
  const { name,phone_number,license_no,password,address } = req.body;
  if(!name || !license_no || !password || !/^\d{11}$/.test(phone_number)){
    return res.status(400).send('Name, license number, password and an 11 digit phone number are required.');
  }
  try{
    const hash = await bcrypt.hash(password,12);
    await db_query("CALL shop_signup($1,$2,$3,$4,$5)",[name,phone_number,license_no,hash,address || null]);
    const shop=await db_query(`select ${SHOP_COLUMNS} from shop where license_no=$1`,[license_no]);
    await db_query("insert into admin_log values($1,$2)",[name,"procedure:shop_signup"]);
    res.status(200).send(shop);
  }
  catch(error){
    sendDbError(res,error,'Error adding row to the database.');
  }
});


router.post('/customerinfo',async(req,res)=>{
      const {phone_number}=req.body;
      const query="insert into customer (name) values($1)";
      const values=[phone_number];
      try{
        const result=await db_query(query,values);
        console.log(result);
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
    res.status(200).send(shop);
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
    res.status(200).send(user);
  } catch (error) {
    sendDbError(res,error,'Error logging in to the database.');
  }
});



router.post('/shop/product_update', async (req, res) => {
  const { product_id,license_no,availability,discount } = req.body;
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
    const query="select sub_category from category where sub_id=any (select distinct category from category)";
    const result= await db_query(query,[]);
    console.log("Checking result");
    console.log(result);
    const categories=[];
    for (const row of result) {
        //console.log(typeof(row.sub_category));
        categories.push(row.sub_category);
    }
    //console.log(categories[1]);
    const final_result=[];
    
    let i=0;
    for(const category of categories){
      const f_result=[];
        const values=[category];
        console.log(values);
        const sub_query="select sub_id,category,sub_category from category where category=(select sub_id from category where sub_category=$1)";
        const sub_result= await db_query(sub_query,values);
        //console.log(sub_result);
        for(const row of sub_result){
            const sub_category={id:row.sub_id,name:row.category,cat:row.sub_category};
            //console.log(sub_category);
            f_result.push(sub_category);
        }
        const object={key:category,value: f_result};
        console.log(object);
        final_result.push(object);
    }
    console.log(final_result);
    res.status(200).json(final_result)
  }catch(error){
    console.error('Error deleting row:', error);
    res.status(500).send('Error deleting row from the database.');
  }
});

router.post('/shop/add_product', async (req, res) => {
  const { product_name,brand_name,price,availability,discount,license_no,sub_id } = req.body;
  const amount=priceNumber(price);
  const percent=discount || 0;
  if(!product_name || !license_no || !sub_id || !(amount>0) || !validPercent(percent)){
    return res.status(400).send('Product name, shop, subcategory, price and a discount from 0 to 99 are required.');
  }
  const d=applyDiscount(amount,Number(percent));
  try{
    const product_id=await db.tx(async (t)=>{
      const { id }=await t.one('select count_product() as id');
      await t.none('INSERT INTO product (product_name,brand_name,id,price) VALUES ($1,$2,$3,$4)',
        [product_name,brand_name,String(id),`Rs.${amount}`]);
      await t.none('INSERT INTO discount (product_id,shop_license,availability,discount,discounted_price) VALUES ($1,$2,$3,$4,$5)',
        [String(id),license_no,String(availability || 'true'),d.discount,d.discounted_price]);
      await t.none('INSERT INTO product_category (s_id,product_id) VALUES ($1,$2)',[sub_id,String(id)]);
      return String(id);
    });
    res.status(200).send({ product_id });
  }
  catch(error) {
    sendDbError(res,error,'Error adding product to the database.');
  }
});


router.post('/shop_show_products',async(req,res)=>{
  const {license_No}=req.body;
  console.log(license_No);
  const query="select d.discount,d.availability,p.product_name,p.brand_name,p.price,p.id,p.image from (select * from shop  where license_no=$1) s join discount d on s.license_no=d.shop_license join product p on d.product_id=p.id";
  const values = [license_No];
  try{
    const result=await db_query(query,values);
    console.log('Row deleted successfully:', result);
    res.status(200).send(result);
  }
  catch(error){
    console.error('Error showing products', error);
    res.status(500).send('Error showing products from the database.');
  }
})


router.post('/shop/signout', async (req, res) => {
  //const temp=(req.body);
  const { license_no } = req.body;

  // Update the row in the database
  const deleteQuery = 'DELETE FROM SHOP WHERE license_no = $1';
  const deleteQuery2 = 'DELETE FROM DISCOUNT WHERE license_no = $1';
  const values = [license_no];
  try {
    const result = await db.query(deleteQuery, values);
    const res=await db.query(deleteQuery2,values);
    console.log('Row deleted successfully:', result);
    res.status(200).send('Row deleted successfully!');
  } catch (error) {
    console.error('Error deleting row:', error);
    res.status(500).send('Error deleting row from the database.');
  }
});


router.post('/shop_delete_product', async (req, res) => {
    const { product_id,shop_license } = req.body;
    console.log(product_id);
    console.log(shop_license);
    try{
      const deleteQuery = 'DELETE FROM DISCOUNT WHERE product_id = $1 and shop_license=$2';
      const values = [product_id,shop_license];
      const result = await db_query(deleteQuery, values);
      console.log('Row deleted successfully:', result);
      res.status(200).send('Row deleted successfully!');
    }
    catch(error){
      console.error('Error deleting row:', error);
      res.status(500).send('Error deleting row from the database.');
    }
})


router.get('/',async(req,res)=>{
    
    try{
      const query="select sub_category from category where sub_id=any (select distinct category from category)";
      const result= await db_query(query,[]);
      console.log("Checking result");
      console.log(result);
      const categories=[];
      for (const row of result) {
          //console.log(typeof(row.sub_category));
          categories.push(row.sub_category);
      }
      //console.log(categories[1]);
      const final_result=[];
      
      let i=0;
      for(const category of categories){
        const f_result=[];
          const values=[category];
          console.log(values);
          const sub_query="select sub_id,category,sub_category from category where category=(select sub_id from category where sub_category=$1)";
          const sub_result= await db_query(sub_query,values);
          //console.log(sub_result);
          for(const row of sub_result){
              const sub_category={id:row.sub_id,name:row.category,cat:row.sub_category};
              //console.log(sub_category);
              f_result.push(sub_category);
          }
          const object={key:category,value: f_result};
          console.log(object);
          final_result.push(object);
      }
      console.log(final_result);
      res.status(200).json(final_result)
    }catch(error){
      console.error('Error deleting row:', error);
      res.status(500).send('Error deleting row from the database.');
    }
}); 


//router.post('shop/show_products',async(req,res)=>{

router.get('/productsundersubcategory',async(req,res)=>{

});

router.post('/productsundersubcategory',async(req,res)=>{
      let {subcategoryName}=req.body;
      let name=subcategoryName;
      console.log(name);
      name=name.replace("'", " ");
      console.log(name.toLowerCase());
      const product_query="select * from (select * from category  where lower(replace(category.sub_category,'''',' '))=$1) c join product_category pc on c.sub_id=pc.s_id  join product p on pc.product_id=p.id join discount d on d.product_id=p.id;";
      const product_result=await db_query(product_query,[name.toLowerCase()]);
      console.log(product_result);
      res.status(200).json(product_result);
});



router.post('/product_info',async(req,res)=>{
  const {product_id,shop_license}=req.body;
  const query="select * from (select * from discount where product_id=$1 and shop_license=$2) d join product on d.product_id=product.id";
  const params=[product_id,shop_license];
  try {
    const result = await db.query(query, params);
    console.log('Row deleted successfully:', result);
    res.status(200).send('Row deleted successfully!');
  } catch (error) {
    console.error('Error deleting row:', error);
    res.status(500).send('Error deleting row from the database.');
  }
});

router.post('/searchbar',async(req,res)=>{
  let {text}=req.body;
  console.log(text);
  text="%"+text.toUpperCase()+"%";
  console.log(text);
  const query="select * from  (select * from product  where upper(product_name) like $1) p join discount d on d.product_id=p.id join shop s on s.license_no=d.shop_license";
  try{
    const result=await db.query(query,[text]);
    console.log(result);
    if(result.length==0){
      res.status(500).send('Nothing to be shown');
    }
    else{
      res.status(200).json(result);
    }
  }
  catch(error){
    console.error('Error deleting row:', error);
    res.status(500).send('Error deleting row from the database.');
  }
})


router.post('/order',async(req,res)=>{
  const {customer_phone,products}=req.body;
  
  //const query="Insert into cart_customer (customer_phone) values($1)";
  try {
    const query="Insert into cart_customer (customer_phone,id) values($1,$2)";
    let cart_id_num=await db.query("select count_cust()",[]);
    console.log(cart_id_num);
    cart_id_num=cart_id_num[0].count_cust;
    console.log(cart_id_num);
    const params=[customer_phone,cart_id_num];
    const result = await db.query(query, params);
    console.log('Row inserted successfully:', result);
    let pro=[];
    for(let product of products){
      const values=[cart_id_num,product.product_id,product.license,product.quantity];
      console.log(product.product_id);
      const query="insert into cart_product (id,product_id,license,quantity) values($1,$2,$3,$4)";
      try{
        const result=await db.query(query,values);
        console.log('Row inserted successfully:', result);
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


router.post('/make_review',async(req,res)=>{
  const {customer_phone,shop_license,product_id,opinion,rating}=req.body;
  const values=[customer_phone,shop_license,product_id,opinion,rating];
  const query="insert into product_review (customer_phone,shop_license,product_id,opinion,rating) values($1,$2,$3,$4,$5)";
  try {
    const result = await db.query(query, values);
    console.log('Row deleted successfully:', result);
    res.status(200).send('Row deleted successfully!');
  } catch (error) {
    console.error('Error deleting row:', error);
    res.status(500).send('Error deleting row from the database.');
  }
});

router.post('/show_reviews',async(req,res)=>{
  const {product_id,shop_license}=req.body;
  const values=[product_id,shop_license];
  const query="select c.phone_number,c.name,r.opinion,r.rating from product_review r join customer c on c.phone_number=r.customer_phone where product_id=$1 and shop_license=$2";
  try {
    const result = await db.query(query, values);
    console.log(result);
    res.status(200).send(result);
  } catch (error) {
    console.error('Error deleting row:', error);
    res.status(500).send('Error deleting row from the database.');
  }
});

router.post('/show_orders',async(req,res)=>{
  const {shop_license}=req.body;
  const values=[shop_license];
  //const query='SELECT ccu.id cid,c.phone_number number,c.name,p.product_name product,p.id,p.brand_name,p.price,cpr.quantity FROM cart_customer ccu JOIN cart_product cpr on ccu.id=cpr.id join customer c on ccu.customer_phone=c.phone_number join product p on p.id=cpr.product_id WHERE cpr.license=$1';
  const qu='select o.id,o.product_id,o.quantity,o.license,o.time,p.product_name,p.brand_name,p.price,p.image from order_table o join product p on o.product_id=p.id where license=$1';
  try {
    const result = await db.query(qu, values);
    console.log(result);
    res.status(200).send(result);
  } catch (error) {
    console.error('Error showing orders', error);
    res.status(500).send('Error showing orders from the database.');
  }
});


router.post('/add_to_cart',async(req,res)=>{
  const {customer_phone,products}=req.body;
  let id;
  const qu="select id from cart_customer where customer_phone=$1";
  const pa=[customer_phone];
  id=await db.query(qu,pa);
  id=id[0].id;
  for(let p of products){
    const query1='select * from cart_product where id=$1 and product_id=$2 and license=$3';
    let values=[id,p.product_id,p.license,p.quantity];
    const result1 = await db.query(query1, values);
    if(result1.length>0){
      const query2='update cart_product set quantity=$4 where id=$1 and product_id=$2 and license=$3';
      const result2 = await db.query(query2, values);
      res.status(200).send('Order added to cart');
    }
    else{
      const query='insert into cart_product values($1,$2,$4,$3);';
      try {
        const result = await db.query(query, values);
        res.status(200).send('Order added to cart');
      } catch (error) {
        console.error('Error confirming order', error);
        res.status(500).send('Order added to cart');
      }
    }
  }
});



router.post('/show_cart',async(req,res)=>{
  const {customer_phone}=req.body;
  console.log("customer phone:",customer_phone);
  let id;
  const qu="select id from cart_customer where customer_phone=$1";
  const pa=[customer_phone];
  id=await db.query(qu,pa);
  const query='select * from cart_product join product on cart_product.product_id=product.id join discount on cart_product.product_id=discount.product_id where cart_product.id=$1 '
  const val=[id[0].id];
  try{
    const result = await db.query(query, val);
    console.log("result",result);
    res.status(200).send(result);
  }
  catch(error){
    console.error('Error showing cart', error);
    res.status(500).send('Error showing cart from the database.');
}
});


router.post('/confirm_order',async(req,res)=>{
  const {customer_phone,billing_address}=req.body;
  let id;
  const qu="select id from cart_customer where customer_phone=$1";
  const pa=[customer_phone];
  id=await db.query(qu,pa);
  id=id[0].id;
  try{
    const query_sum="select cust_price_sum($1) as sum;";
    const val_sum=[customer_phone];
    const l_sum = await db.query(query_sum, val_sum);
    console.log(l_sum[0].sum);
    let sum=l_sum[0].sum;
    const query_de='call balance_deduct($1,$2)';
    const val_de=[sum,id];
    const result_de = await db.query(query_de, val_de);
    const query_pay='select count(*) as c from payment';
    const r = await db.query(query_pay);
    let pay_id=r[0].c;
    const pay_query='insert into payment (id,amount,billing_address,c_phone,transaction_status) values($1,$2,$3,$4)';
    const stst="paid"
    const pay_val=[pay_id,sum,billing_address,customer_phone,stst];
    const query='delete from cart_product where id=$1';
    const val=[id];
    const result = await db.query(query, val);
    res.status(200).send("confirmed successfully");
  }
  catch(error){
    console.error('Error confirming order', error);
    res.status(500).send('Error confirming order from the database.');
  }
});

router.post('/checkout',async(req,res)=>{
  const {customer_phone}=req.body;
  const query="call cust_price_sum($1,$2)";
  let sum;
  const val=[customer_phone,sum];
  try{
    const result = await db.query(query, val);
    console.log(result);
    res.status(200).send(result);
  }
  catch(error){
    console.error('Error confirming order', error);
    res.status(500).send('Error confirming order from the database.');
  }
});


router.post('/shop_confirmation',async(req,res)=>{
  const {shop_license,products}=req.body;
  const val=[shop_license];
  for(let p of products){
    const query1='delete from order_table where id=$1 and product_id=$2 and license=$3';
    try{
      let values=[p.id,p.product_id,p.license,p.quantity,p.time];
      const result1 = await db.query(query1, values);
      const query='insert into history values($1,$2,$4,$5,$3)';
      const result = await db.query(query, values);
      //console.log(result);
    }catch(error){
    console.error('Error confirming order', error);
    res.status(500).send('Error confirming order from the database.');
  }
}
res.status(200).send("parsi");
});

router.post('/show_order_history',async(req,res)=>{
  const {customer_phone}=req.body;
  const query='select * from history h join product p on h.product_id=p.id where h.id=(select id from cart_customer where customer_phone=$1)';
  const val=[customer_phone];
  try{
    const result=await db.query(query,val);
    console.log(result);
    res.status(200).send(result);
  }catch(error){
    console.error('Error showing history', error);
    res.status(500).send('Error showing history from the database.');
  }
});

router.post('show_payment_history',async(req,res)=>{ 
  const {customer_phone}=req.body;
  const query='select * from payment where c_phone=$1';
  const val=[customer_phone];
  try{
    const result=await db.query(query,val);
    console.log(result);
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
app.use(router);
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());


const PORT=process.env.PORT || 3000;
app.listen(PORT,()=>{
  console.log(`Server is listening on port ${PORT}`);
});

