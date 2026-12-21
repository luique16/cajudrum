import { createPublisher } from "./Publisher.js";
import type { Publisher, Subscribable } from "./types/general.js";

// It's been very difficult to solve compatibility problems, since they are usually on an iPhone belonging to Nick
// Guesswork has only gotten me so far, it's time to start trying to catch errors and make them reportable

// We catch two things: uncaught errors, and unhandled promise rejections
// We make the log subscribable so the React ui can make a button appear once there are errors to report

const logEntries:LogEntry[] = [];
const publisher:Publisher = createPublisher();

export const errorLog:ErrorLog = {
  getEntryCount() {
    return logEntries.length;
  },
  getMessage() {
    if (!logEntries.length)
      return "Não há erros para relatar. Não sei como você encontrou esta mensagem!";

    const labels:Record<string, string> = {
      type: 'tipo',
      message: 'mensagem',
      at: 'local',
      error: 'erro',
      errorName: 'nomeDoErro',
      errorMessage: 'mensagemDoErro',
      stack: 'pilha',
      reason: 'motivo'
    };

    return errorReportPreamble + JSON.stringify({
      navegador: navigator.userAgent,
      erros: logEntries.map(entry => Object.fromEntries(
        Object.entries(entry).map(([key, value]) => [
          labels[key] || key,
          key === 'type' ? (value === 'Error' ? 'Erro' : 'Rejeição não tratada') : value
        ])
      ))
    });
  },
  subscribe: publisher.subscribe,
  unsubscribe: publisher.unsubscribe
}


window.addEventListener('error', function({message, filename, lineno, colno, error}:ErrorEvent) {
  const logEntry:ErrorLogEntry = {
    type: 'Error',
    message,
    at: `${filename}:${lineno}.${colno}`,
    error
  };

  extendWithErrorDetails(logEntry, error);

  addToLog(logEntry);
});


window.addEventListener('unhandledrejection', function({reason}:PromiseRejectionEvent) {
  const logEntry: UnhandledRejectionLogEntry = {
    type: 'Unhandled rejection',
    reason: reason
  };

  extendWithErrorDetails(logEntry, reason as Error);

  addToLog(logEntry);
});


function extendWithErrorDetails(logEntry:LogEntry, error:Error) {
  if (error){
    logEntry.errorName = error.name;
    logEntry.errorMessage = error.message;
    if (error.stack)
      logEntry.stack = error.stack;
  }
}


function addToLog(logEntry:LogEntry) {
  logEntries.push(logEntry);
  publisher.publish();
}


const errorReportPreamble = "Que pena que você teve problemas ao usar o Caju Drum! Copie este relatório de erros e abra uma issue em https://github.com/luique16/cajudrum/issues\n\nRelatório de erros:\n";


interface ErrorLog extends Subscribable {
  getEntryCount(): number
  getMessage(): string
}


interface LogEntry {
  type: 'Error' | 'Unhandled rejection'
  errorName?: string
  errorMessage?: string
  stack?: string
}


interface ErrorLogEntry extends LogEntry {
  type: 'Error'
  message: string | Event
  at: string
  error: Error
}


interface UnhandledRejectionLogEntry extends LogEntry {
  type: 'Unhandled rejection'
  reason: any

}
