import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AppNavbar } from '../components/AppNavbar';
import { StatusBadge } from '../components/StatusBadge';
import { entriesApi, testcasesApi } from '../services/api';

export function EntryPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [entry, setEntry] = useState(null);
  const [testCases, setTestCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [code, setCode] = useState('');
  const [explanation, setExplanation] = useState('');
  const [savingEntry, setSavingEntry] = useState(false);

  // Review & Confirm state
  const [autoCheckedAck, setAutoCheckedAck] = useState(false);
  const [findingNotes, setFindingNotes] = useState({});
  const [confirming, setConfirming] = useState(false);

  // New test case form (passed unchecked by default)
  const [tcInput, setTcInput] = useState('');
  const [tcExpected, setTcExpected] = useState('');
  const [tcActual, setTcActual] = useState('');
  const [tcPassed, setTcPassed] = useState(false);
  const [addingTest, setAddingTest] = useState(false);

  // Inline edit test case
  const [editingTcId, setEditingTcId] = useState(null);
  const [editTc, setEditTc] = useState({ input: '', expected: '', actual: '', passed: false });

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [entryData, tcData] = await Promise.all([entriesApi.get(id), testcasesApi.list(id)]);
      setEntry(entryData);
      setCode(entryData.code || '');
      setExplanation(entryData.explanation || '');
      setTestCases(tcData);

      const notesMap = {};
      (entryData.findingNotes || []).forEach((n) => {
        notesMap[n.findingIndex] = n.note;
      });
      setFindingNotes(notesMap);
    } catch (err) {
      setError(err.message || 'Failed to load entry');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [id]);

  const codeChanged = entry ? code !== entry.code : false;
  const hasFailedTest = testCases.some((t) => !t.passed);

  async function handleSaveEntry(e) {
    e.preventDefault();
    if (codeChanged) {
      const confirmed = window.confirm(
        'Changing the code will clear confirmations and notes, delete all test cases, and rerun automated checks. Continue?'
      );
      if (!confirmed) return;
    }

    setSavingEntry(true);
    setError('');
    setSuccess('');
    try {
      const updated = await entriesApi.update(id, { code, explanation });
      setEntry(updated);
      setCode(updated.code);
      setExplanation(updated.explanation || '');
      if (codeChanged) {
        setTestCases([]);
        setAutoCheckedAck(false);
        setFindingNotes({});
        setSuccess('Code updated. Automated checks rerun and confirmations cleared.');
      } else {
        setSuccess('Entry saved.');
      }
    } catch (err) {
      setError(err.message || 'Failed to save entry');
    } finally {
      setSavingEntry(false);
    }
  }

  async function handleConfirm(e) {
    e.preventDefault();
    setConfirming(true);
    setError('');
    setSuccess('');
    try {
      const findings = entry.findings || [];
      const notesPayload = findings.map((_, idx) => ({
        findingIndex: idx,
        note: findingNotes[idx] || ''
      }));
      const updated = await entriesApi.confirm(id, notesPayload);
      setEntry(updated);
      setSuccess('Entry confirmed and marked as Verified.');
    } catch (err) {
      setError(err.message || 'Failed to confirm entry');
    } finally {
      setConfirming(false);
    }
  }

  async function handleDeleteEntry() {
    if (!window.confirm('Delete this entry and all its test cases? This cannot be undone.')) {
      return;
    }
    setError('');
    try {
      await entriesApi.remove(id);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Failed to delete entry');
    }
  }

  async function handleAddTestCase(e) {
    e.preventDefault();
    setAddingTest(true);
    setError('');
    setSuccess('');
    try {
      const res = await testcasesApi.create(id, {
        input: tcInput,
        expected: tcExpected,
        actual: tcActual,
        passed: tcPassed
      });
      setTestCases((prev) => [...prev, res.testCase]);
      setEntry((prev) => (prev ? { ...prev, status: res.status } : prev));
      setTcInput('');
      setTcExpected('');
      setTcActual('');
      setTcPassed(false);
      setSuccess('Test case added.');
    } catch (err) {
      setError(err.message || 'Failed to add test case');
    } finally {
      setAddingTest(false);
    }
  }

  function startEditTestCase(tc) {
    setEditingTcId(tc._id);
    setEditTc({
      input: tc.input || '',
      expected: tc.expected || '',
      actual: tc.actual || '',
      passed: Boolean(tc.passed)
    });
  }

  async function handleSaveTestCase(tcId) {
    setError('');
    setSuccess('');
    try {
      const res = await testcasesApi.update(id, tcId, editTc);
      setTestCases((prev) => prev.map((t) => (t._id === tcId ? res.testCase : t)));
      setEntry((prev) => (prev ? { ...prev, status: res.status } : prev));
      setEditingTcId(null);
      setSuccess('Test case updated.');
    } catch (err) {
      setError(err.message || 'Failed to update test case');
    }
  }

  async function handleDeleteTestCase(tcId) {
    if (!window.confirm('Delete this test case?')) return;
    setError('');
    setSuccess('');
    try {
      const res = await testcasesApi.remove(id, tcId);
      setTestCases((prev) => prev.filter((t) => t._id !== tcId));
      setEntry((prev) => (prev ? { ...prev, status: res.status } : prev));
      setSuccess('Test case deleted.');
    } catch (err) {
      setError(err.message || 'Failed to delete test case');
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FBF9FF]">
        <AppNavbar />
        <div className="mx-auto max-w-6xl px-4 py-12 text-center text-sm text-[#1E1147]/65">
          Loading entry...
        </div>
      </div>
    );
  }

  if (!entry) {
    return (
      <div className="min-h-screen bg-[#FBF9FF]">
        <AppNavbar />
        <div className="mx-auto max-w-3xl px-4 py-12">
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            {error || 'Entry not found.'}
          </div>
          <Link to="/dashboard" className="mt-4 inline-block text-sm font-semibold text-[#6D3FE8] hover:underline">
            ← Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const findings = entry.findings || [];
  const autoChecklist = entry.autoChecklist || [];
  const allNotesValid = findings.every((_, idx) => (findingNotes[idx] || '').trim().length >= 20);

  return (
    <div className="min-h-screen bg-[#FBF9FF]">
      <AppNavbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link to="/dashboard" className="text-xs font-semibold text-[#6D3FE8] hover:underline">
              ← Back to Dashboard
            </Link>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-extrabold tracking-tight text-[#1E1147]">{entry.projectName}</h1>
              <span className="rounded-md bg-[#F4F0FF] px-2.5 py-0.5 text-xs font-semibold text-[#6D3FE8]">
                {entry.aiTool}
              </span>
              <StatusBadge status={entry.status} />
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  entry.riskLevel === 'High'
                    ? 'border-red-200 bg-red-50 text-red-700'
                    : entry.riskLevel === 'Medium'
                    ? 'border-[#D7C7FC] bg-[#EDE7FE] text-[#5B2ED6]'
                    : 'border-[#E5DCFA] bg-[#F4F0FF] text-[#1E1147]/75'
                }`}
              >
                {entry.riskLevel || 'Low'} risk
              </span>
            </div>
            <p className="mt-1 text-sm text-[#1E1147]/75">{entry.task}</p>
          </div>

          <button
            type="button"
            onClick={handleDeleteEntry}
            className="self-start rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 sm:self-center"
          >
            Delete Entry
          </button>
        </div>

        {error && (
          <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {error}
          </div>
        )}
        {success && (
          <div role="status" className="mb-6 rounded-xl border border-[#D7C7FC] bg-[#F4F0FF] px-4 py-3 text-sm font-medium text-[#5B2ED6]">
            {success}
          </div>
        )}

        {/* Review & Confirm Panel */}
        <section className="mb-8 rounded-2xl border border-[#E5DCFA] bg-white p-6 shadow-card">
          <h2 className="text-lg font-bold text-[#1E1147]">Review & Confirm</h2>
          <p className="mt-1 text-xs text-[#1E1147]/70">
            Note: <span className="font-semibold">Auto-checked</span> means no known patterns were found, not that the code is correct.
          </p>

          {hasFailedTest && (
            <div role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              A failing test case blocks Verified status. Fix or update the failing test before confirming.
            </div>
          )}

          {entry.status === 'Verified' ? (
            <div className="mt-4 rounded-xl border border-[#D7C7FC] bg-[#F4F0FF] p-4 text-sm font-semibold text-[#5B2ED6]">
              Verified by developer.
            </div>
          ) : (
            <form onSubmit={handleConfirm} className="mt-4 space-y-4">
              {findings.length > 0 ? (
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-[#1E1147]/80">
                    Write a short note (20+ characters) for each possible issue before confirming:
                  </p>
                  {findings.map((f, idx) => {
                    const noteVal = findingNotes[idx] || '';
                    return (
                      <div key={`${f.rule}-${f.line}-${idx}`} className="rounded-xl border border-[#E5DCFA] bg-[#FBF9FF] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#1E1147]">
                          <span>#{idx + 1} Line {f.line}: {f.rule}</span>
                          <span className="text-[#1E1147]/60">{noteVal.trim().length}/20 chars</span>
                        </div>
                        <textarea
                          rows={2}
                          required
                          value={noteVal}
                          onChange={(e) => setFindingNotes((prev) => ({ ...prev, [idx]: e.target.value }))}
                          placeholder="Explain why this is safe or how you addressed it..."
                          className="mt-2 w-full rounded-lg border border-[#E5DCFA] bg-white p-2.5 text-xs text-[#1E1147] focus:border-[#6D3FE8] focus:outline-none"
                        />
                      </div>
                    );
                  })}
                </div>
              ) : (
                <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#E5DCFA] bg-[#FBF9FF] p-3.5 text-sm font-semibold text-[#1E1147]">
                  <input
                    type="checkbox"
                    checked={autoCheckedAck}
                    onChange={(e) => setAutoCheckedAck(e.target.checked)}
                    className="h-4 w-4 accent-[#6D3FE8]"
                  />
                  I have reviewed this Auto-checked code and confirm it is ready.
                </label>
              )}

              <button
                type="submit"
                disabled={
                  confirming ||
                  hasFailedTest ||
                  (findings.length > 0 ? !allNotesValid : !autoCheckedAck)
                }
                className="btn-primary rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                {confirming ? 'Confirming...' : 'Confirm & Verify'}
              </button>
            </form>
          )}
        </section>

        {/* Possible Issues (Static Scan) */}
        <section className="mb-8 rounded-2xl border border-[#E5DCFA] bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wide text-[#1E1147]/75">
              Possible Issues ({findings.length})
            </h2>
            <span className="text-xs font-semibold text-[#1E1147]/60">Automated syntax & risk scan</span>
          </div>
          {findings.length === 0 ? (
            <p className="mt-2 text-sm text-[#1E1147]/70">No possible issues detected by static scan.</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {findings.map((f, idx) => (
                <li key={`${f.rule}-${f.line}-${idx}`} className="rounded-xl border border-[#E5DCFA] bg-[#FBF9FF] p-3.5 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-[#1E1147]">
                      Line {f.line}: {f.rule}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        f.severity === 'High'
                          ? 'border border-red-200 bg-red-50 text-red-700'
                          : 'bg-[#EDE7FE] text-[#5B2ED6]'
                      }`}
                    >
                      {f.severity}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#1E1147]/75">Suggested fix: {f.suggestedFix}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Code & Optional Explanation */}
          <section className="lg:col-span-7 space-y-6">
            <form onSubmit={handleSaveEntry} className="rounded-2xl border border-[#E5DCFA] bg-white p-6 shadow-card">
              <h2 className="text-lg font-bold text-[#1E1147]">Code & Explanation (Optional)</h2>

              {codeChanged && (
                <div role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                  Warning: Saving changed code will clear confirmations and notes, delete all test cases, and rerun automated checks.
                </div>
              )}

              <div className="mt-4">
                <label htmlFor="entry-code" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#1E1147]/80">
                  Code
                </label>
                <textarea
                  id="entry-code"
                  rows={10}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="w-full rounded-xl border border-[#E5DCFA] bg-[#FBF9FF] p-3.5 font-mono text-xs text-[#1E1147] focus:border-[#6D3FE8] focus:outline-none"
                />
              </div>

              <div className="mt-4">
                <label htmlFor="entry-explanation" className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#1E1147]/80">
                  Developer Explanation (Optional)
                </label>
                <textarea
                  id="entry-explanation"
                  rows={3}
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  placeholder="Optional notes about what this code does..."
                  className="w-full rounded-xl border border-[#E5DCFA] bg-white p-3.5 text-sm text-[#1E1147] placeholder:text-[#1E1147]/40 focus:border-[#6D3FE8] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingEntry}
                className="btn-primary mt-4 rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                {savingEntry ? 'Saving...' : 'Save Code & Explanation'}
              </button>
            </form>

            {/* Optional Test Cases */}
            <div className="rounded-2xl border border-[#E5DCFA] bg-white p-6 shadow-card">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#1E1147]">Test Cases (Optional)</h2>
                <span className="text-xs font-semibold text-[#1E1147]/60">
                  {testCases.filter((t) => t.passed).length}/{testCases.length} passing
                </span>
              </div>

              {testCases.length === 0 ? (
                <p className="mt-4 rounded-xl border border-dashed border-[#E5DCFA] bg-[#FBF9FF] p-4 text-center text-xs text-[#1E1147]/65">
                  No test cases added yet.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {testCases.map((tc) => (
                    <li key={tc._id} className="rounded-xl border border-[#E5DCFA] bg-[#FBF9FF] p-4">
                      {editingTcId === tc._id ? (
                        <div className="space-y-2.5">
                          <input
                            type="text"
                            value={editTc.input}
                            onChange={(e) => setEditTc({ ...editTc, input: e.target.value })}
                            placeholder="Input"
                            className="w-full rounded-lg border border-[#E5DCFA] bg-white px-3 py-1.5 font-mono text-xs"
                          />
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <input
                              type="text"
                              value={editTc.expected}
                              onChange={(e) => setEditTc({ ...editTc, expected: e.target.value })}
                              placeholder="Expected"
                              className="w-full rounded-lg border border-[#E5DCFA] bg-white px-3 py-1.5 font-mono text-xs"
                            />
                            <input
                              type="text"
                              value={editTc.actual}
                              onChange={(e) => setEditTc({ ...editTc, actual: e.target.value })}
                              placeholder="Actual"
                              className="w-full rounded-lg border border-[#E5DCFA] bg-white px-3 py-1.5 font-mono text-xs"
                            />
                          </div>
                          <label className="flex items-center gap-2 text-xs font-semibold text-[#1E1147]">
                            <input
                              type="checkbox"
                              checked={editTc.passed}
                              onChange={(e) => setEditTc({ ...editTc, passed: e.target.checked })}
                              className="h-4 w-4 accent-[#6D3FE8]"
                            />
                            Passed
                          </label>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleSaveTestCase(tc._id)}
                              className="btn-primary rounded-lg px-3 py-1.5 text-xs font-semibold"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingTcId(null)}
                              className="rounded-lg border border-[#E5DCFA] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E1147]"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div className="space-y-1 font-mono text-xs text-[#1E1147]">
                            <div><span className="font-sans font-semibold text-[#1E1147]/65">Input:</span> {tc.input || '—'}</div>
                            <div><span className="font-sans font-semibold text-[#1E1147]/65">Expected:</span> {tc.expected || '—'}</div>
                            <div><span className="font-sans font-semibold text-[#1E1147]/65">Actual:</span> {tc.actual || '—'}</div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                tc.passed
                                  ? 'bg-[#EDE7FE] text-[#5B2ED6]'
                                  : 'border border-red-200 bg-red-50 text-red-700'
                              }`}
                            >
                              {tc.passed ? 'Passed' : 'Failed'}
                            </span>
                            <button
                              type="button"
                              onClick={() => startEditTestCase(tc)}
                              className="rounded-lg border border-[#E5DCFA] bg-white px-2.5 py-1 text-xs font-semibold text-[#1E1147] hover:bg-[#F4F0FF]"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTestCase(tc._id)}
                              className="rounded-lg border border-red-200 bg-white px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {/* Suggested Test Cases */}
              {(entry.suggestedTests || []).length > 0 && (
                <div className="mt-6 border-t border-[#E5DCFA] pt-5">
                  <h3 className="text-sm font-bold text-[#1E1147]">Suggested Test Cases</h3>
                  <p className="mt-0.5 text-xs text-[#1E1147]/65">
                    Accept a suggestion to pre-fill the form below, then run it and enter the actual result.
                  </p>
                  <ul className="mt-3 space-y-2">
                    {entry.suggestedTests.map((st, idx) => (
                      <li key={idx} className="flex flex-col gap-2 rounded-xl border border-[#E5DCFA] bg-[#FBF9FF] p-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="font-mono text-xs text-[#1E1147]">
                          <div><span className="font-sans font-semibold text-[#1E1147]/65">Input:</span> {st.input}</div>
                          <div><span className="font-sans font-semibold text-[#1E1147]/65">Expected:</span> {st.expected}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setTcInput(st.input);
                            setTcExpected(st.expected);
                            setTcActual('');
                            setTcPassed(false);
                          }}
                          className="self-start rounded-lg border border-[#D7C7FC] bg-white px-3 py-1.5 text-xs font-semibold text-[#6D3FE8] hover:bg-[#F4F0FF] sm:self-center"
                        >
                          Accept Suggestion
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Add Test Case Form */}
              <form onSubmit={handleAddTestCase} className="mt-6 border-t border-[#E5DCFA] pt-5 space-y-3">
                <h3 className="text-sm font-bold text-[#1E1147]">Add Test Case</h3>
                <input
                  type="text"
                  required
                  value={tcInput}
                  onChange={(e) => setTcInput(e.target.value)}
                  placeholder="Input (required)"
                  className="w-full rounded-xl border border-[#E5DCFA] px-3 py-2 font-mono text-xs focus:border-[#6D3FE8] focus:outline-none"
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={tcExpected}
                    onChange={(e) => setTcExpected(e.target.value)}
                    placeholder="Expected output (required)"
                    className="w-full rounded-xl border border-[#E5DCFA] px-3 py-2 font-mono text-xs focus:border-[#6D3FE8] focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={tcActual}
                    onChange={(e) => setTcActual(e.target.value)}
                    placeholder="Actual output (required)"
                    className="w-full rounded-xl border border-[#E5DCFA] px-3 py-2 font-mono text-xs focus:border-[#6D3FE8] focus:outline-none"
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#1E1147]">
                    <input
                      type="checkbox"
                      checked={tcPassed}
                      onChange={(e) => setTcPassed(e.target.checked)}
                      className="h-4 w-4 accent-[#6D3FE8]"
                    />
                    Test passed
                  </label>
                  <button
                    type="submit"
                    disabled={addingTest}
                    className="btn-primary rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    {addingTest ? 'Adding...' : 'Add Test Case'}
                  </button>
                </div>
              </form>
            </div>
          </section>

          {/* Automatic Checklist & Code Outline */}
          <aside className="lg:col-span-5 space-y-6">
            <div className="rounded-2xl border border-[#E5DCFA] bg-white p-6 shadow-card">
              <h2 className="text-lg font-bold text-[#1E1147]">Automatic Checklist</h2>
              <p className="mt-1 text-xs text-[#1E1147]/65">
                Populated automatically from static analysis, separate from developer confirmation.
              </p>

              <div className="mt-4 space-y-2.5">
                {autoChecklist.length === 0 ? (
                  <p className="text-xs text-[#1E1147]/60">No automatic checklist data for this entry.</p>
                ) : (
                  autoChecklist.map((c) => (
                    <div key={c.item} className="flex items-center justify-between rounded-xl border border-[#E5DCFA] bg-[#FBF9FF] p-3">
                      <div>
                        <div className="text-sm font-semibold capitalize text-[#1E1147]">{c.item}</div>
                        {c.lines && c.lines.length > 0 && (
                          <div className="text-xs text-red-700">Lines: {c.lines.join(', ')}</div>
                        )}
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          c.result === 'Needs review'
                            ? 'border border-red-200 bg-red-50 text-red-700'
                            : c.result === 'No issue found'
                            ? 'bg-[#EDE7FE] text-[#5B2ED6]'
                            : 'bg-[#F4F0FF] text-[#1E1147]/65'
                        }`}
                      >
                        {c.result}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-[#E5DCFA] bg-white p-6 shadow-card">
              <h2 className="text-lg font-bold text-[#1E1147]">Code Outline (Assist)</h2>
              <p className="mt-1 text-xs text-[#1E1147]/65">
                Auto-extracted structure to help you review. Outlines never count as your explanation.
              </p>

              <div className="mt-4 space-y-3 text-xs">
                <div>
                  <span className="font-bold text-[#1E1147]">Functions:</span>{' '}
                  <span className="font-mono text-[#1E1147]/80">
                    {(entry.explanationOutline?.functions || []).length > 0
                      ? entry.explanationOutline.functions.join(', ')
                      : 'None detected'}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-[#1E1147]">Imports / Requires:</span>{' '}
                  <span className="font-mono text-[#1E1147]/80">
                    {(entry.explanationOutline?.imports || []).length > 0
                      ? entry.explanationOutline.imports.join(', ')
                      : 'None detected'}
                  </span>
                </div>
                <div>
                  <span className="font-bold text-[#1E1147]">Routes:</span>{' '}
                  <span className="font-mono text-[#1E1147]/80">
                    {(entry.explanationOutline?.routes || []).length > 0
                      ? entry.explanationOutline.routes.join(', ')
                      : 'None detected'}
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
