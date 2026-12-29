import { Link } from "react-router-dom";

function OrderPlaceholderPage({ title, description, owner, links = [] }) {
  return (
    <section className="container foundation-placeholder" aria-labelledby="order-placeholder-title">
      <p className="eyebrow">Area pemesanan</p>
      <h1 id="order-placeholder-title">{title}</h1>
      <p>{description}</p>
      <p className="foundation-placeholder__status">Dalam pengembangan</p>
      <p className="foundation-placeholder__owner">Penanggung jawab: {owner}</p>
      {links.length > 0 && (
        <nav className="foundation-placeholder__links" aria-label="Navigasi pemesanan">
          {links.map((link) => (
            <Link className="button button--primary" key={link.to} to={link.to}>
              {link.label}
            </Link>
          ))}
        </nav>
      )}
    </section>
  );
}

export default OrderPlaceholderPage;
