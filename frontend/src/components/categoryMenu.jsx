import { Link } from "react-router-dom";

const CategoryMenu = ({ categories, onSelect }) => (
  <div className="category-panel">
    <div className="category-columns">
      {categories.map((category) => (
        <section key={category.key}>
          <Link
            to={`/searchbar?category=${category.value[0].name}`}
            onClick={onSelect}
          >
            {category.key}
          </Link>
          {category.value.map((subcategory) => (
            <Link
              key={subcategory.id}
              to={`/searchbar?category=${subcategory.id}`}
              onClick={onSelect}
            >
              {subcategory.cat}
            </Link>
          ))}
        </section>
      ))}
    </div>
  </div>
);

export default CategoryMenu;
