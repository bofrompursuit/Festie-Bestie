/* eslint-disable @next/next/no-img-element */
const VENMO = "https://venmo.com/u/beau_moldenhauer";

export function Footer() {
  return (
    <footer className="site-footer">
      <a className="footer-qr" href={VENMO} target="_blank" rel="noopener" aria-label="Donate on Venmo: @beau_moldenhauer">
        <img src="/brand/venmo-qr.svg" alt="QR code for venmo.com/u/beau_moldenhauer" width={88} height={88} />
      </a>
      <div className="footer-text">
        <p>
          Donate to my SMB &amp; my future apps through Venmo:{" "}
          <a href={VENMO} target="_blank" rel="noopener">@beau_moldenhauer</a>
        </p>
        <p className="footer-meta">
          <a href="https://bob2bsolutionsarchitect.vercel.app/" target="_blank" rel="noopener">BO B2B Solutions</a>
          <span aria-hidden> · </span>© {new Date().getFullYear()} Festie Bestie<span aria-hidden> · </span><a href="https://commons.wikimedia.org" target="_blank" rel="noopener noreferrer">Photos: Wikipedia / Wikimedia Commons</a>
        </p>
      </div>
    </footer>
  );
}
