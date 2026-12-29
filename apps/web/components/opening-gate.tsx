/** Runs before paint: the opening plays once per session, and only when you land at the top of the front page. */
const GATE = `(function(){var d=document.documentElement.dataset;try{if(sessionStorage.opened||location.pathname!=="/"||location.hash)d.opened="1";else{sessionStorage.opened="1";setTimeout(function(){d.opened="1"},4500)}}catch(e){d.opened="1"}})()`;

export function OpeningGate() {
  return <script dangerouslySetInnerHTML={{ __html: GATE }} />;
}
