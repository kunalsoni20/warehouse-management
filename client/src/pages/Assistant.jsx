import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Alert } from '../components/ui.jsx';

const EXAMPLES = [
  'Which products are low in stock?',
  'What expires in the next 30 days?',
  'What should I reorder, and how many?',
  'What is the total stock value?',
  'Which products are moving fastest?',
  'How many FB-2001 do we have?',
];

// Ask questions about the inventory in plain English.
// The browser only talks to our own backend. The backend answers with its built-in
// assistant, or with an AI model if the owner has configured one. Users never need a key.
export default function Assistant() {
  const [mode, setMode] = useState(null); // 'builtin' or 'ai'
  const [question, setQuestion] = useState('');
  const [chat, setChat] = useState([]); // [{ question, answer, source, error }]
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api('/ai/status').then((d) => setMode(d.mode)).catch(() => setMode('builtin'));
  }, []);

  async function ask(text) {
    const q = text.trim();
    if (!q || busy) return;
    setBusy(true);
    setQuestion('');
    try {
      const { answer, source } = await api('/ai/ask', { method: 'POST', body: { question: q } });
      setChat((c) => [...c, { question: q, answer, source }]);
    } catch (e) {
      setChat((c) => [...c, { question: q, error: e.message }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="row-between">
        <h1>Assistant</h1>
        {mode && (
          <span className={`badge ${mode === 'ai' ? 'ok' : ''}`}>
            {mode === 'ai' ? 'AI model connected' : 'Built-in assistant'}
          </span>
        )}
      </div>
      <div className="card">
        <p className="muted">
          Ask about stock levels, expiry, reordering and stock value. Answers come from the live inventory at the
          moment you ask. The assistant can read data but cannot change it.
        </p>
        {mode === 'builtin' && (
          <p className="muted small-text">
            The built-in assistant understands the kinds of question shown below and needs no API key. With an AI
            key set on the server it also understands free-form questions.
          </p>
        )}
        <div className="chips">
          {EXAMPLES.map((e) => (
            <button key={e} className="chip" onClick={() => ask(e)} disabled={busy}>
              {e}
            </button>
          ))}
        </div>

        <div className="chat">
          {chat.map((item, i) => (
            <div key={i}>
              <div className="bubble me">{item.question}</div>
              {item.error ? (
                <Alert>{item.error}</Alert>
              ) : (
                <div className="bubble ai">
                  {item.answer}
                  <span className="bubble-source">{item.source === 'ai' ? 'AI model' : 'Built-in assistant'}</span>
                </div>
              )}
            </div>
          ))}
          {busy && <div className="bubble ai muted">Working...</div>}
        </div>

        <form
          className="sku-row"
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
          }}
        >
          <input
            placeholder="Type your question..."
            value={question}
            maxLength={500}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <button className="btn primary" disabled={busy || !question.trim()}>
            Ask
          </button>
        </form>
      </div>
    </>
  );
}
