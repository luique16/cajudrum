import { errorLog } from "cajudrum-core";
import { useState } from "react";
import { useSubscription } from "../hooks/useSubscription";
import { toggleOverlay } from "./Overlay";

export function About(): JSX.Element {
  const [errorCount, setErrorCount] = useState(errorLog.getEntryCount());
  const errorButtonVisibilityClass = errorCount ? '' : 'hidden';
  const [errorReportIsVisibile, setErrorReportIsVisibile] = useState(false);

  useSubscription(errorLog, () => setErrorCount(errorLog.getEntryCount()));

  return (
    <div className="viewport-wrapper">
      <div id="about" className="welcome">
        <img src="images/caju.svg" style={{height:"80pt"}}/>
        <h1>Bem-vindo ao Cajudrum!</h1>
        <p>No seu colo ou no bolso, uma forma fácil de criar e compartilhar ritmos de samba.</p>
        <p>Mande sugestões e ritmos para o <a target="_blank" href="https://github.com/luique16/cajudrum" rel="noreferrer">Caju Drum no GitHub</a>!</p>
        <p>
          <a target="_blank" href="https://jamofalltrades.com" rel="noreferrer">Conheça o autor</a>
          <br/>
          <a target="_blank" href="https://github.com/luique16/cajudrum" rel="noreferrer">Veja o código do Caju Drum</a>
          <br/>
          <a target="_blank" href="https://github.com/mooseling/BananaDrum" rel="noreferrer">Baseado no BananaDrum, de James Stevenson (Licença MIT)</a> — © 2022 James Stevenson
        </p>
        <div className={errorButtonVisibilityClass}>
          <button
            id="report-error"
            className='push-button'
            onClick={() => setErrorReportIsVisibile(true)}
          >Houve erros! Toque para ver o relatório de erros.</button>
          <br/><br/>
          <div className={`display-linebreak ${errorReportIsVisibile ? '' : 'hidden'}`}>
            <p>{errorLog.getMessage()}</p>
            <br/>
          </div>
        </div>
        <button
          id="load-button"
          className="push-button"
          onClick={() => {
            toggleOverlay('about', 'hide');
            setErrorReportIsVisibile(false);
          }}
        >Voltar pro beat!</button>
      </div>
    </div>
  );
}
