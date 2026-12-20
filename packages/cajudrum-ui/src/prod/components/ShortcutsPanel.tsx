import { toggleOverlay } from './Overlay.js';


export function ShortcutsPanel(): JSX.Element {
  return (
    <div
      className="shortcuts-overlay-backdrop"
      onClick={event => {
        if (event.target === event.currentTarget)
          toggleOverlay('shortcuts', 'hide');
      }}
    >
      <section className="shortcuts-panel" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title">
        <header className="shortcuts-header">
          <h2 id="shortcuts-title">Atalhos</h2>
          <button
            className="push-button small gray"
            onClick={() => toggleOverlay('shortcuts', 'hide')}
            aria-label="Fechar atalhos"
          >✕</button>
        </header>
        <dl className="shortcuts-list">
          <dt>Espaço</dt><dd>Tocar / parar</dd>
          <dt>Clique na régua</dt><dd>Ir para o ponto uma vez, sem marcar início</dd>
          <dt>Shift+clique ou clique direito</dt><dd>Marcar fim</dd>
          <dt>Arrastar na régua</dt><dd>Marcar início e fim</dd>
          <dt>Toque simples / toque longo</dt><dd>Ir para o ponto uma vez / marcar fim</dd>
          <dt>I / O</dt><dd>Marcar início / fim na posição atual</dd>
          <dt>Shift+I / Shift+O</dt><dd>Remover marcador de início / fim</dd>
          <dt>Home</dt><dd>Limpar marcadores e voltar ao começo</dd>
          <dt>Esc</dt><dd>Fechar menu; sem menu aberto, limpar marcadores e voltar ao começo</dd>
          <dt>Ctrl/Cmd+C, X, V</dt><dd>Copiar, recortar e colar seleção</dd>
          <dt>Ctrl/Cmd+Z</dt><dd>Desfazer</dd>
          <dt>Ctrl/Cmd+Shift+Z ou Ctrl+Y</dt><dd>Refazer</dd>
          <dt>Ctrl/Cmd+S</dt><dd>Salvar rápido</dd>
          <dt>Ctrl/Cmd+Shift+S</dt><dd>Abrir Meus beats</dd>
          <dt>Alt (segurar)</dt><dd>Ativar modo de excluir polirritmos</dd>
          <dt>1–9</dt><dd>Aplicar batida à célula sob o mouse</dd>
          <dt>0</dt><dd>Apagar célula sob o mouse</dd>
          <dt>Backspace / Delete</dt><dd>Apagar célula sob o mouse; com seleção, apagar seleção</dd>
        </dl>
        <button className="push-button shortcuts-done" onClick={() => toggleOverlay('shortcuts', 'hide')}>
          Fechar
        </button>
      </section>
    </div>
  );
}
