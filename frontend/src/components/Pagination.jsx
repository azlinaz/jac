import "./Pagination.css";

export default function Pagination({ page, pageCount, onPageChange, label = "items" }) {
  if (pageCount <= 1) return null;

  return (
    <nav className="app-pagination" aria-label={`${label} pagination`}>
      <button type="button" onClick={() => onPageChange(page - 1)} disabled={page === 1}>
        Previous
      </button>
      <span>Page {page} of {pageCount}</span>
      <button type="button" onClick={() => onPageChange(page + 1)} disabled={page === pageCount}>
        Next
      </button>
    </nav>
  );
}
