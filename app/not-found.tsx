import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="shell-home">
      <h1>ไม่พบหน้านี้</h1>
      <p>ลิงก์อาจผิดหรือหน้านี้ถูกย้ายแล้ว</p>
      <Link className="shell-card" href="/">กลับหน้าแรก</Link>
    </main>
  );
}
