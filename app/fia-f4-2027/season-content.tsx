"use client";
import Image from "next/image";
import Link from "next/link";
import { Backdrop } from "@/components/ui/backdrop";
import { CNSRCFooter } from "@/components/ui/footer";
import { Glass } from "@/components/ui/glass";
import { SectionHeading } from "@/components/ui/section-heading";
import { points, prizes, registrationUrl, regulationsUrl, rounds } from "./data";
import { LanguageSwitch, type SeasonLanguage } from "./language-switch";
import { useState } from "react";
import "./season.css";

export default function F4SeasonPage() {
  const [language, setLanguage] = useState<SeasonLanguage>("es");
  const en = language === "en";
  const t = (es: string, english: string) => en ? english : es;
  return (
    <Backdrop orbs={[{ color: "red", x: 0, y: 500, w: 650, h: 650, opacity: 0.35 }]}>
      <header className="f4-nav">
        <Link href="/" aria-label="CNSRC, inicio"><Image src="/sponsors/cnsrc.png" alt="CNSRC" width={120} height={32} style={{ objectFit: "contain", width: "auto", height: 32 }} /></Link>
        <nav aria-label={t("Navegación del campeonato", "Championship navigation")}><a href="#calendario">{t("Calendario", "Calendar")}</a><a href="#formato">{t("Formato", "Format")}</a><a href="#premios">{t("Premios", "Prizes")}</a><a href="#inscripcion">{t("Inscripción", "Registration")}</a></nav>
        <div className="f4-nav-actions"><LanguageSwitch language={language} onChange={setLanguage} /><Link className="f4-back" href="/">← CNSRC</Link></div>
      </header>
      <main>
        <section className="f4-hero" aria-labelledby="hero-title">
          <div className="f4-hero-image" role="img" aria-label="Ilustración de un monoplaza de Fórmula 4 en pista" />
          <div className="f4-hero-content f4-wrap">
            <div className="f4-kicker"><span /> ADEC · ACC · IRACING</div>
            <p className="f4-overline">Campeonato Nacional SimRacing Cuba</p>
            <h1 id="hero-title">FIA F4 <em>2027</em></h1>
            <p className="f4-lead">{t("Ocho rondas. Una temporada. La competición cubana de monoplazas abre sus puertas al mundo.", "Eight rounds. One season. Cuban open-wheel racing welcomes drivers from around the world.")}</p>
            <div className="f4-actions"><a className="f4-button f4-button-primary" href="#inscripcion">{t("Inscríbete", "Register")} <span>↗</span></a><a className="f4-button" href="#reglamento">{t("Consultar reglamento", "View regulations")} <span>↗</span></a></div>
            <div className="f4-start"><span>{t("INICIO DE TEMPORADA", "SEASON START")}</span><strong>24 {t("ENERO", "JANUARY")} 2027</strong><span>{t("DOMINGO", "SUNDAY")} · 2:00 PM EST</span></div>
          </div>
        </section>
        <div className="f4-wrap f4-content">
          <section className="f4-facts" aria-label={t("Datos del campeonato", "Championship details")}>
            {[["08", t("RONDAS", "ROUNDS")], ["16", t("CARRERAS", "RACES")], [t("ENERO — MARZO", "JANUARY — MARCH"), t("TEMPORADA 2027", "2027 SEASON")], ["iRacing", t("PLATAFORMA", "PLATFORM")], ["FIA F4", t("VEHÍCULO", "CAR")], ["CUBA +", t("PARTICIPACIÓN INTERNACIONAL", "INTERNATIONAL ENTRIES")]].map(([value,label]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}
          </section>
          <section id="premios" className="f4-section">
            <SectionHeading eyebrow={t("01 / EN JUEGO", "01 / PRIZES AT STAKE")} title={t("Premios para competir en grande", "Prizes worth racing for")} />
            <div className="f4-prize-layout">
              <Glass stripe className="f4-prize-feature" pad={30}><span className="f4-label">{t("CAMPEÓN GENERAL", "OVERALL CHAMPION")}</span><div className="f4-wec">WEC <span>↗</span></div><h3>{t("Una carrera del mundial, en vivo.", "Experience a world championship race live.")}</h3><p>{t("El campeón general recibirá una entrada para asistir a una carrera del Campeonato Mundial de Resistencia.", "The overall champion receives a ticket to attend a World Endurance Championship race.")}</p></Glass>
              <div className="f4-prize-list">{prizes.map(([position, amount]) => <Glass key={position} className="f4-prize-row" pad={20}><span className="f4-position">{position}<small> / {t("PUESTO", "PLACE")}</small></span><strong>{amount} <small>iDOLLARS</small></strong></Glass>)}</div>
            </div>
          </section>
          <section id="calendario" className="f4-section">
            <SectionHeading eyebrow={t("02 / TEMPORADA 2027", "02 / 2027 SEASON")} title={t("El calendario", "Calendar")} right={<span className="f4-muted mono">{t("DOMINGOS", "SUNDAYS")} · 2:00 PM EST</span>} />
            <p className="f4-intro">{t("Ocho domingos entre enero y marzo. Dos carreras en cada ronda.", "Eight Sundays from January through March. Two races per round.")}</p>
            <div className="f4-rounds">{rounds.map(([date, iso, track, layout], i) => <article className="f4-round" key={iso}><div className="f4-round-top"><span>{t("RONDA", "ROUND")} {String(i + 1).padStart(2,"0")}</span><span>↗</span></div><time dateTime={iso}>{date}<small>2027</small></time><h3>{track}</h3><div className="f4-layout-name">{layout}</div><div className="f4-round-line" /></article>)}</div>
          </section>
          <section id="formato" className="f4-section">
            <SectionHeading eyebrow={t("03 / EN PISTA", "03 / ON TRACK")} title={t("Formato de competición", "Competition format")} />
            <p className="f4-intro">{t("Una clasificación y dos oportunidades de sumar en cada ronda.", "One qualifying session and two chances to score points each round.")}</p>
            <div className="f4-format">{[["01", t("Entrenamientos", "Practice"), "30 MIN", t("Sesión de práctica.", "Practice session.")], ["02", t("Clasificación", "Qualifying"), "10 MIN", t("Máximo dos vueltas cronometradas.", "Maximum of two timed laps.")], ["03", t("Carrera 1", "Race 1"), "35 KM", t("La cantidad de vueltas varía según la longitud de cada trazado.", "Lap count varies according to each circuit layout length.")], ["04", t("Carrera 2", "Race 2"), "70 KM", t("Los diez primeros de la carrera 1 invierten su orden; el resto mantiene su posición detrás. La cantidad de vueltas varía según la longitud de cada trazado.", "The top ten from Race 1 start in reverse order; the remaining drivers line up behind them. Lap count varies by circuit layout length.")]].map(([number,name,duration,detail]) => <Glass key={number} pad={22}><span className="f4-label">{number} / {t("SESIÓN", "SESSION")}</span><h3>{name}</h3><strong className="f4-duration">{duration}</strong><p>{detail}</p></Glass>)}</div>
            <p className="f4-note">{t("Los sábados podrán celebrarse sesiones de práctica con el mismo formato. No otorgan puntos ni forman parte de los resultados oficiales.", "Saturday practice sessions may use the same format. They award no points and are not part of official results.")}</p>
            <div className="f4-points"><div><span className="f4-label">{t("PUNTUACIÓN", "SCORING")}</span><h3>{t("Dos carreras.", "Two races.")}<br />{t("Todos los puntos cuentan.", "Every point counts.")}</h3><p>{t("Los puntos de ambas carreras se acumulan para determinar la clasificación general.", "Points from both races count toward the overall championship standings.")}</p></div><div className="f4-table-wrap"><table><caption className="sr-only">{t("Puntos por posición en cada carrera", "Points by finishing position in each race")}</caption><thead><tr><th scope="col">POS.</th><th scope="col">{t("CARRERA 1", "RACE 1")}</th><th scope="col">{t("CARRERA 2", "RACE 2")}</th></tr></thead><tbody>{points.map(([first,second], i) => <tr key={i}><th scope="row">{String(i+1).padStart(2,"0")}</th><td>{first}</td><td>{second}</td></tr>)}</tbody></table></div></div>
          </section>
          <section className="f4-section"><SectionHeading eyebrow={t("04 / CLASIFICACIONES", "04 / STANDINGS")} title={t("Dos formas de competir", "Two ways to compete")} /><div className="f4-two"><Glass stripe pad={26}><span className="f4-label">{t("ABIERTA A TODOS", "OPEN TO ALL")}</span><h3>{t("Clasificación general", "Overall standings")}</h3><p>{t("Pilotos cubanos y extranjeros compiten por la clasificación general y sus premios.", "Cuban and international drivers compete for the overall standings and prizes.")}</p></Glass><Glass pad={26}><span className="f4-label">{t("PILOTOS CUBANOS", "CUBAN DRIVERS")}</span><h3>{t("Clasificación nacional", "National standings")}</h3><p>{t("Una clasificación independiente reservada a los pilotos cubanos.", "Separate standings are reserved for Cuban drivers.")}</p></Glass></div></section>
          <section id="inscripcion" className="f4-section f4-register"><div><span className="f4-label">{t("05 / ÚNETE A LA PARRILLA", "05 / JOIN THE GRID")}</span><h2>{t("Tu temporada", "Your season")}<br /><em>{t("comienza aquí.", "starts here.")}</em></h2><p>{t("Abierto a pilotos cubanos y extranjeros, sujeto al reglamento deportivo y a la aprobación correspondiente del ACC.", "Open to Cuban and international drivers, subject to sporting regulations and approval by the ACC.")}</p><div className="f4-actions"><a className="f4-button f4-button-primary" href={registrationUrl ?? "#inscripcion"} data-placeholder={!registrationUrl || undefined}>{t("Inscripción próximamente", "Registration link coming soon")} ↗</a></div><p className="f4-muted">{t("Enlace provisional: reemplaza el destino en data.ts cuando esté disponible el formulario oficial.", "Placeholder link: replace its destination in data.ts when the official form is available.")}</p></div><div className="f4-requirements"><div><span>{t("CUOTA", "ENTRY FEE")}</span><strong>2,50 USD</strong><small>{t("Pago previsto por PayPal", "Payment planned via PayPal")}</small></div><div><span>{t("EDAD MÍNIMA", "MINIMUM AGE")}</span><strong>{t("16 años", "16 years")}</strong><small>{t("Menores de 18: autorización del padre, madre o tutor legal.", "Under 18: parent or legal guardian consent required.")}</small></div><div><span>{t("LICENCIA", "LICENSE")}</span><strong>{t("Licencia de esports", "Esports license")}</strong><small>{t("Válida conforme a la normativa aplicable.", "Valid under applicable regulations.")}</small></div></div></section>
          <section id="reglamento" className="f4-section f4-doc"><div><span className="f4-label">{t("06 / DOCUMENTACIÓN", "06 / DOCUMENTS")}</span><h2>{t("Reglamento deportivo", "Sporting regulations")}</h2><p>{t("Consulta las condiciones completas del campeonato cuando esté disponible el documento oficial.", "Read the full rules when the official document is available.")}</p></div><a className="f4-button" href={regulationsUrl ?? "#reglamento"} data-placeholder={!regulationsUrl || undefined}>{t("PDF del reglamento próximamente", "Regulations PDF coming soon")} ↗</a></section>
          <section className="f4-section"><SectionHeading eyebrow={t("07 / ORGANIZACIÓN", "07 / ORGANIZERS")} title={t("Entidades", "Organizers")} /><div className="f4-organizers"><a className="f4-organizer-link" href="https://adecesports.com/" target="_blank" rel="noopener noreferrer" aria-label="Visit the ADEC website"><Glass pad={22}><Image src="/sponsors/adec.png" alt={t("Logo de ADEC", "ADEC logo")} width={110} height={55} style={{ objectFit: "contain" }} /><div><strong>ADEC</strong><p>Cuban Electronic Sports Association · Organizer</p></div></Glass></a><a className="f4-organizer-link" href="https://www.instagram.com/automovil_club_de_cuba/" target="_blank" rel="noopener noreferrer" aria-label="Visit ACC on Instagram"><Glass pad={22}><Image src="/sponsors/acc.png" alt={t("Logo del Automóvil Club de Cuba", "Automobile Club of Cuba logo")} width={110} height={55} style={{ objectFit: "contain" }} /><div><strong>ACC</strong><p>Automobile Club of Cuba · Sporting oversight</p></div></Glass></a></div></section>
        </div>
      </main>
      <CNSRCFooter language={language} />
    </Backdrop>
  );
}
















