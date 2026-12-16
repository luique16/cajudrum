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
        <p>On your lap or in your pocket, an easy way to compose and share samba grooves</p>
        <p>Send feedback and rhythms to <a target="_blank" href="https://github.com/luique16/cajudrum" rel="noreferrer">Caju Drum on GitHub</a>!</p>
        <p>
          <a target="_blank" href="https://jamofalltrades.com" rel="noreferrer">Check out the author</a>
          <br/>
          <a target="_blank" href="https://github.com/luique16/cajudrum" rel="noreferrer">Check out the Caju Drum code</a>
          <br/>
          <a target="_blank" href="https://github.com/mooseling/BananaDrum" rel="noreferrer">Based on BananaDrum by James Stevenson (MIT License)</a> — © 2022 James Stevenson
        </p>
        <div className={errorButtonVisibilityClass}>
          <button
            id="report-error"
            className='push-button'
            onClick={() => setErrorReportIsVisibile(true)}
          >There were errors! Click to view error report.</button>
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
        >Back to my beat!</button>
      </div>
    </div>
  );
}
