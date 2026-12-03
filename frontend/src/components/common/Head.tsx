export default function Head({ title, lead }: { title: string; lead: string }) {
  return (
    <div className="head">
      <h1>{title}</h1>
      <p>{lead}</p>
    </div>
  )
}
