import Link from 'next/link';
import Icon from '@/components/ui/Icon';

export default function NotFound() {
  return (
    <div className="not-found">
      <span className="eyebrow">404 / object not found</span>
      <h1>The API server says it doesn’t exist.</h1>
      <p>That resource is not in this namespace. It may have been deleted, or the context changed under you. Both happen.</p>
      <div className="row" style={{ justifyContent: 'center' }}>
        <Link href="/ops" className="btn btn-primary">Back to Command Center <Icon name="arrowRight" size={14} /></Link>
        <Link href="/" className="btn">Landing</Link>
      </div>
    </div>
  );
}
