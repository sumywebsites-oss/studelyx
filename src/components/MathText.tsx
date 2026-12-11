import katex from 'katex'
import 'katex/dist/katex.min.css'

export function MathText({ children }: { children: string }) {
  const parts = children.split(/(\$[^$]+\$)/g)
  return <>{parts.map((part, index) => {
    if (part.startsWith('$') && part.endsWith('$')) {
      const html = katex.renderToString(part.slice(1, -1), { throwOnError: false })
      return <span key={index} dangerouslySetInnerHTML={{ __html: html }} />
    }
    return <span key={index}>{part}</span>
  })}</>
}
