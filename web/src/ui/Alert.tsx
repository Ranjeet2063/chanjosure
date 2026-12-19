import { useTexts } from '../i18n'
import { errorMessage } from '../lib/errors'

export default function Alert({ error }: { error?: unknown }) {
  const t = useTexts()
  if (!error) return null
  return (
    <p role="alert" className="rounded-md border-2 border-gone bg-white px-4 py-3 font-semibold text-gone">
      {errorMessage(error, t)}
    </p>
  )
}
