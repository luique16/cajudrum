(function() {
  const cajuDrumVersion = '1.8.3';

  let errorLog = "Que pena que você teve problemas ao usar o Caju Drum! Copie esta página inteira e envie para o repositório do Cajudrum: https://github.com/luique16/cajudrum\n(Baseado no BananaDrum, de James Stevenson (Licença MIT) — © 2022 James Stevenson.)\n\n\n";
  window.onerror =  function(message, url, lineNumber, columnNumber, error) {
    reportTopLevelError(message, url, lineNumber, columnNumber, error);
  };


  if (!window.AudioContext) {
    if (window.webkitAudioContext)
      window.AudioContext = window.webkitAudioContext;
    else
      displayNoAudioContextMessage();
  }
  if (window.AudioContext) {
    requestPermissionsIfiOS()
      .then(loadCajuDrum)
      .catch(displayAudioPermissionsRequiredMessage);
  }


  function reportTopLevelError(message, url, lineNumber, columnNumber, error) {
    addErrorReportToLog(message, url, lineNumber, columnNumber, error);
    displayErrorReportButton();
  }


  function addErrorReportToLog(message, url, lineNumber, columnNumber, error) {
    let errorReport = '================================================\n';
    errorReport += 'Exceção capturada na inicialização:\n';
    errorReport += message + '\n';
    errorReport += url + ':' + lineNumber + '.' + columnNumber + '\n';
    if (error) {
      errorReport += error.name + '\n';
      errorReport += error.message + '\n';
      if (error.stack)
        errorReport += '\n' + error.stack + '\n';
    }
    errorReport += '\n';
    errorReport += 'Navegador:\n';
    errorReport += navigator.userAgent;
    errorReport += '\n\n';

    errorLog += errorReport;
  }


  function displayErrorReportButton() {
    const elementToReplace = document.getElementById('load-button-wrapper');
    if (!elementToReplace)
      return;

    const blurb = document.createElement('p');
    blurb.innerText = "Algo deu errado e o Caju Drum não vai funcionar. Envie um relatório de erros para eu fazer o Caju Drum funcionar no seu aparelho.";

    const button = document.createElement('button');
    button.innerText = 'Gerar relatório de erros';
    button.addEventListener('click', function() {
      document.body.innerText = errorLog;
    });

    const newWrapperDiv = document.createElement('div');
    newWrapperDiv.appendChild(blurb);
    newWrapperDiv.appendChild(button);

    elementToReplace.replaceWith(newWrapperDiv);
  }


  function displayNoAudioContextMessage() {
    const elementToReplace = document.getElementById('load-button-wrapper');
    if (elementToReplace) {
      elementToReplace.innerHTML = "<p>Foi mal, mas o Caju Drum não funciona neste navegador.</p><p>O Caju Drum precisa de um recurso do navegador chamado AudioContext, mas não encontrou esse recurso. Tente atualizar o navegador ou, se não resolver, <a href=https://github.com/luique16/cajudrum>fale com a gente no GitHub</a>. Talvez eu precise corrigir alguma coisa!</p>";
    }
  }


  function displayAudioPermissionsRequiredMessage() {
    const elementToReplace = document.getElementById('load-button-wrapper');
    if (elementToReplace) {
      elementToReplace.innerHTML = "<p>No iOS, o Caju Drum precisa da sua permissão para tocar sons, mas pode parecer que está pedindo acesso ao microfone. Recarregue a página e conceda a permissão. Foi mal pela confusão!</p>";
    }
  }


  function loadCajuDrum() {
    const script = document.createElement('script');
    script.src = 'bundle.js?v=' + cajuDrumVersion;
    document.body.appendChild(script);
  }


  function requestPermissionsIfiOS() {
    if(/(iPad|iPhone|iPod)/g.test(navigator.userAgent)) {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia)
        return navigator.mediaDevices.getUserMedia({video:false, audio:true});
    }

    return new Promise(resolve => resolve());
  }
})();
