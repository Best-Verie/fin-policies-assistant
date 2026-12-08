import { useT } from '../app/prefs'
import { InfoIcon } from '../components/Icons'
import { wrap } from '../components/ui'

export default function AboutPage() {
  const t = useT()
  return (
    <div className={wrap}>
      <h1 className="m-0 text-[clamp(25px,4.4vw,34px)] leading-tight font-extrabold tracking-tight">{t.about_title}</h1>
      {t.about.map((s) => (
        <section key={s.h} className="border-b border-line py-5">
          <h2 className="m-0 mb-1.5 text-[19px] font-bold">{s.h}</h2>
          <p className="m-0 max-w-[700px]">{s.p}</p>
        </section>
      ))}
      <p className="mt-5.5 flex gap-2.5 rounded-xl bg-primary-soft px-4 py-3.5 text-[15px]">
        <InfoIcon className="mt-0.5" />
        <span>{t.disclaimer}</span>
      </p>
    </div>
  )
}
