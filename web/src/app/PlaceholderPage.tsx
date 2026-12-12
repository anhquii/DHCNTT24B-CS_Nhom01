/** Màn tạm cho route chưa làm; người phụ trách thay bằng màn thật trong features/. */
export function PlaceholderPage({ title }: { title: string }) {
  return (
    <section>
      <h1>{title}</h1>
      <p>Màn hình đang được xây dựng.</p>
    </section>
  )
}
