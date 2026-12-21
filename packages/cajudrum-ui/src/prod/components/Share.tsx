/* eslint-disable react/no-unescaped-entities */
import { useState, useContext, useCallback } from 'react';
import { getShareLink } from 'cajudrum-core';
import { toggleOverlay } from './Overlay.js';
import { ArrangementPlayerContext } from './arrangement/ArrangementViewer.js';
import { useStateSubscription } from '../hooks/useStateSubscription.js';
import { CajuDrumContext } from '../components/CajuDrumViewer.js';
import { SmallSpacer } from './SmallSpacer.js';


const haveNativeSharing = navigator.share !== undefined;
const haveClipboardAccess = navigator.clipboard !== undefined;


export function Share(): JSX.Element {
  const [url, setUrl] = useState('');
  const cajuDrum = useContext(CajuDrumContext);

  const close = () => {
    toggleOverlay('share', 'hide');
    setUrl('');
  }

  const showLink = () => setUrl(getShareLink(cajuDrum.currentState));
  const selectContent = useCallback(event => window.getSelection().selectAllChildren(event.currentTarget), []);

  return (
    <div className="viewport-wrapper">
      <div id="share" className="welcome">
        <div className="share-content-wrapper">
          <>
            { url ?
              (<>
                <h2>Aqui está seu beat:</h2>
                <div className="beat-url">
                  <p onClick={selectContent}>{url}</p>
                  <ShareOrCopyButton url={url}/>
                  </div>
              </>) :
              (<>
                <h2>Pronto pra compartilhar este beat?</h2>
                <button className="push-button shiny-link" onClick={showLink}>Gerar link!</button>
              </>)
            }
            <p>Manda pros amigos ou salva pra você!</p>
          </>
        </div>
        <button
          id="load-button"
          className="push-button"
          onClick={close}
        >Voltar pro beat!</button>
      </div>
    </div>
  );
}


function ShareOrCopyButton({url}:{url:string}): JSX.Element {
  return (
    <div id="share-link-buttons" style={{display:'flex', flexDirection:'row', justifyContent:'center'}}>
      {haveNativeSharing ? <NativeShareButton url={url} /> : null}
      {haveNativeSharing && haveClipboardAccess ? <SmallSpacer /> : null}
      {haveClipboardAccess ? <CopyUrlButton url={url} /> : null}
    </div>
  );
}


function NativeShareButton({url}:{url:string}): JSX.Element {
  const arrangement = useContext(ArrangementPlayerContext).arrangement;
  const arrangementTitle = useStateSubscription(arrangement, arrangement => arrangement.title);
  const sharedTitle = arrangementTitle ? arrangementTitle + ' - Caju Drum' : 'Caju Drum - Ritmos de Samba';

  return (
      <button
        className="push-button"
        onClick={() => navigator.share({
          url,
          title: sharedTitle
        })}
      >Compartilhar</button>
    );
}


function CopyUrlButton({url}:{url:string}): JSX.Element {
  const [copyText, setCopyText] = useState('Copiar');

  return (
      <button
        className="push-button"
        onClick={
          () => {
            navigator.clipboard.writeText(url).then(() => {
              setCopyText('Copiado!');
              setTimeout(() => setCopyText('Copiar'), 3000);
            }, () => {
              setCopyText('Não deu certo :(');
              setTimeout(() => setCopyText('Copiar'), 3000);
            })
          }
        }
      >{copyText}</button>
    );
}
