import { LanguageSwitch, say, useTexts } from './i18n'
import { CONTRACT_ID } from './lib/config'
import { useDemo } from './lib/useDemo'
import Demo from './screens/Demo'
import Home from './screens/Home'
import Proofs from './ui/Proofs'

export default function App() {
  const t = useTexts()
  const demo = useDemo()
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-4">
        <div>
          <p className="text-2xl leading-tight font-extrabold tracking-tight">ChanjoSure</p>
          <p className="leading-tight text-slate">{t.testMoney}</p>
        </div>
        <LanguageSwitch />
      </header>

      <div className="flex-1">
        {demo.phase === 'home' && <Home onStart={demo.start} error={demo.error} />}
        {demo.phase === 'starting' && (
          <main className="mx-auto max-w-6xl px-5 py-14">
            <h1 className="text-4xl font-extrabold">{t.starting.title}</h1>
            <p role="status" className="mt-3 text-xl">
              {demo.busy && say(demo.busy, t)}…
            </p>
            <p className="mt-1 max-w-prose text-slate">{t.starting.note}</p>
            <div className="mt-6 max-w-sm">
              <Proofs proofs={demo.proofs} />
            </div>
          </main>
        )}
        {demo.phase === 'ready' && demo.data && <Demo demo={demo} />}
      </div>

      <footer className="border-t border-ice">
        <div className="mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-2 px-5 py-6">
          <p>
            {t.footer.name}
          </p>
          <a className="font-semibold text-box underline underline-offset-3" href={`https://stellar.expert/explorer/testnet/contract/${CONTRACT_ID}`} target="_blank" rel="noreferrer">
            {t.footer.contract}
          </a>
          <a className="font-semibold text-box underline underline-offset-3" href="https://github.com/edouardkne/chanjosure" target="_blank" rel="noreferrer">
            {t.footer.code}
          </a>
        </div>
      </footer>
    </div>
  )
}
