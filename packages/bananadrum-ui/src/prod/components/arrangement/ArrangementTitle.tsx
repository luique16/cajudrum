import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { ArrangementPlayerContext } from "./ArrangementViewer";
import { useStateSubscription } from "../../hooks/useStateSubscription";
import type { ArrangementView } from "bananadrum-core/types";
import { useSubscription } from "../../hooks/useSubscription";
import { useEditCommand } from '../../hooks/useEditCommand';



// The title IS the rename control: tapping/clicking it (or tabbing to
// it and pressing Enter/Space) turns it into an input. There is no
// separate edit button, and the title area is always visible — with
// no title yet it shows a muted placeholder inviting a tap to name
// the beat, instead of hiding.
export function ArrangementTitle(
  {editMode, onEditStart, onEditEnd}:
  {editMode:boolean, onEditStart:()=>void, onEditEnd:()=>void}
): JSX.Element {
  const arrangement = useContext(ArrangementPlayerContext).arrangement;
  const title = useStateSubscription(arrangement, (arrangement:ArrangementView) => arrangement.title);
  const edit = useEditCommand();

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editMode) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editMode]);

  const [inputValue, setInputValue] = useState(arrangement.title);
  useSubscription(arrangement, () => setInputValue(arrangement.title));

  const keyUpHandler = useCallback((event: React.KeyboardEvent) => {
    if (event.key === 'Enter') { // Enter means submit the changes and stop editing
      edit({arrangement, newTitle: (event.target as HTMLInputElement).value});
      onEditEnd();
    }

    if (event.key === 'Escape') { // Escape means stop editing and discard the changes
      setInputValue(arrangement.title);
      onEditEnd();
    }
  }, []);

  // Click out of the input means submit the changes and stop editing
  const blurHandler = useCallback((event: React.FocusEvent) => {
    edit({arrangement, newTitle: (event.target as HTMLInputElement).value});
    onEditEnd();
  }, []);

  const titleKeyDownHandler = useCallback((event: React.KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault(); // Space would otherwise start/stop playback
      onEditStart();
    }
  }, [onEditStart]);

  return (
    <div id="title-wrapper">
      {
        editMode
          ? <input
            className="arrangement-title-input"
            ref={inputRef}
            onBlur={blurHandler}
            onChange={e => setInputValue(e.target.value)}
            onKeyUp={keyUpHandler}
            onKeyDown={e => e.stopPropagation()} // Don't want to trigger global keyboard handlers, like play-on-spacebar
            placeholder="Nome do beat..."
            aria-label="Nome do beat"
            value={inputValue}
            />
          : <h1
            className={`arrangement-title${title ? '' : ' arrangement-title-placeholder'}`}
            role="button"
            tabIndex={0}
            title="Tocar pra renomear o beat"
            aria-label={title ? `Renomear o beat “${title}”` : 'Nomear o beat'}
            onClick={onEditStart}
            onKeyDown={titleKeyDownHandler}
            >
            <span className="arrangement-title-text">{title || 'Beat sem título'}</span>
            <img
              className="arrangement-title-pencil"
              src="images/icons/pencil.svg"
              alt=""
              aria-hidden="true"
              />
          </h1>
      }
    </div>
  );
}
