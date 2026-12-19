import { Keypair } from '@stellar/stellar-sdk'
import { useState } from 'react'
import { useTexts } from '../i18n'
import { type Account, accounts, openAccount } from '../lib/vault'
import Alert from '../ui/Alert'
import Choice from '../ui/Choice'
import { Pin } from '../ui/Field'
import Page, { onBlue } from '../ui/Page'

interface Props {
  idle: boolean
  onOpen(account: Account, key: Keypair): void
  onRegister(): void
  onBack(): void
}

export default function Login({ idle, onOpen, onRegister, onBack }: Props) {
  const t = useTexts()
  const [all] = useState(accounts)
  const [chosen, setChosen] = useState(all.length === 1 ? all[0] : undefined)
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>()

  const open = async () => {
    if (!chosen || busy) return
    setBusy(true)
    setError(undefined)
    try {
      onOpen(chosen, Keypair.fromSecret(await openAccount(chosen, pin)))
    } catch (e) {
      setError(e)
      setPin('')
      setBusy(false)
    }
  }
  const back = (
    <button type="button" className={onBlue} onClick={onBack}>
      {t.back}
    </button>
  )
  return (
    <Page title={t.login.title} aside={back}>
      <div className="max-w-xl space-y-6">
        {idle && <p className="font-semibold">{t.login.idle}</p>}
        {!all.length && <p className="text-lg">{t.login.none}</p>}
        {all.length > 0 && (
          <fieldset>
            <legend className="text-2xl font-bold">{t.login.choose}</legend>
            <div className="mt-3 grid gap-3">
              {all.map((a) => (
                <Choice key={a.address} group="account" name={t.roles[a.role].name} note={t.program.named(a.programName, a.program)} checked={chosen === a} onChoose={() => setChosen(a)} />
              ))}
            </div>
          </fieldset>
        )}
        {chosen && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              void open()
            }}
          >
            <Pin label={t.login.pin} value={pin} autoComplete="current-password" onChange={(e) => setPin(e.target.value)} />
            <Alert error={error} />
            <button type="submit" className="btn btn-main text-lg" disabled={busy || pin.length !== 6}>
              {t.login.open}
            </button>
            <p className="text-slate">{t.login.forgot}</p>
          </form>
        )}
        <button type="button" className={`btn text-lg ${all.length ? '' : 'btn-main'}`} onClick={onRegister}>
          {t.login.register}
        </button>
      </div>
    </Page>
  )
}
