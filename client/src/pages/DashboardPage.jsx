import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppNavbar } from '../components/AppNavbar';
import { StatusBadge } from '../components/StatusBadge';
import { entriesApi } from '../services/api';

const ALLOWED_EXT = /\.(js|jsx|ts|tsx)$/i;
const MAX_FILES = 20;
const MAX_FILE_BYTES = 100 * 1024;
const RISK_ORDER = { High: 0, Medium: 1, Low: 2 };

function RiskBadge({ riskLevel }) {
  const level = riskLevel || 'Low';
  const styles = {
    High: 'border-red-200 bg-red-50 text-red-700',
    Medium: 'border-[#D7C7FC] bg-[#EDE7FE] text-[#5B2ED6]',
    Low: 'border-[#E5DCFA] bg-[#F4F0FF] text-[#1E1147]/75'
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[level] || styles.Low}`}>
      {level} risk
    </span>
  );
}

export function DashboardPage() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Single-entry form
  const [projectName, setProjectName] = useState('');
  const [task, setTask] = useState('');
  const [aiTool, setAiTool] = useState('');
  const [code, setCode] = useState('');
  const [creating, setCreating] = useState(false);

  // Batch drag-and-drop upload
  const [uploadProject, setUploadProject] = useState('');
  const [uploadTool, setUploadTool] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({ done: 0, total: 0 });
  const [failedFiles, setFailedFiles] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkConfirming, setBulkConfirming] = useState(false);

  async function loadEntries() {
    setLoading(true);
    setError('');
    try {
      const data = await entriesApi.list();
      setEntries(data);
    } catch (err) {
      setError(err.message || 'Failed to load entries');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEntries();
  }, []);

  function handleFilesAdded(fileList) {
    const incoming = Array.from(fileList || []);
    const valid = [];
    const rejected = [];

    for (const file of incoming) {
      if (!ALLOWED_EXT.test(file.name)) {
        rejected.push({ name: file.name, reason: 'Only .js, .jsx, .ts, .tsx files are allowed' });
      } else if (file.size > MAX_FILE_BYTES) {
        rejected.push({ name: file.name, reason: 'Exceeds 100 KB limit' });
      } else if (valid.length + selectedFiles.length >= MAX_FILES) {
        rejected.push({ name: file.name, reason: 'Maximum 20 files per upload' });
      } else {
        valid.push(file);
      }
    }

    if (valid.length > 0) {
      setSelectedFiles((prev) => [...prev, ...valid].slice(0, MAX_FILES));
    }
    if (rejected.length > 0) {
      setFailedFiles(rejected);
    }
  }

  async function handleBatchUpload(e) {
    e.preventDefault();
    if (selectedFiles.length === 0) return;

    setUploading(true);
    setError('');
    setSuccess('');
    setFailedFiles([]);
    setUploadProgress({ done: 0, total: selectedFiles.length });

    const createdEntries = [];
    const failures = [];

    for (let i = 0; i < selectedFiles.length; i += 1) {
      const file = selectedFiles[i];
      try {
        const text = await file.text();
        const created = await entriesApi.create({
          projectName: uploadProject.trim(),
          task: file.name,
          aiTool: uploadTool.trim(),
          code: text
        });
        createdEntries.push(created);
      } catch (err) {
        failures.push({ name: file.name, reason: err.message || 'Upload failed' });
      }
      setUploadProgress({ done: i + 1, total: selectedFiles.length });
    }

    if (createdEntries.length > 0) {
      setEntries((prev) => [...createdEntries, ...prev]);
      setSuccess(`Uploaded ${createdEntries.length} file(s) and ran automated analysis.`);
    }
    setFailedFiles(failures);
    setSelectedFiles([]);
    setUploading(false);
  }

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setCreating(true);
    try {
      const created = await entriesApi.create({
        projectName: projectName.trim(),
        task: task.trim(),
        aiTool: aiTool.trim(),
        code
      });
      setEntries((prev) => [created, ...prev]);
      setProjectName('');
      setTask('');
      setAiTool('');
      setCode('');
      setSuccess('Entry recorded and analysed.');
    } catch (err) {
      setError(err.message || 'Failed to create entry');
    } finally {
      setCreating(false);
    }
  }

  async function handleBulkConfirm() {
    if (selectedIds.length === 0) return;
    const ok = window.confirm(
      `Confirm ${selectedIds.length} Auto-checked entry(ies) as Verified? Auto-checked only means no known patterns were found, not that the code is correct.`
    );
    if (!ok) return;

    setBulkConfirming(true);
    setError('');
    setSuccess('');
    try {
      const res = await entriesApi.bulkConfirm(selectedIds);
      const confirmedSet = new Set(res.confirmedIds || []);
      setEntries((prev) =>
        prev.map((e) => (confirmedSet.has(e._id) ? { ...e, status: 'Verified', developerConfirmed: true } : e))
      );
      setSelectedIds([]);
      setSuccess(`Confirmed ${confirmedSet.size} entry(ies) as Verified.`);
    } catch (err) {
      setError(err.message || 'Bulk confirm failed');
    } finally {
      setBulkConfirming(false);
    }
  }

  const counts = entries.reduce(
    (acc, item) => {
      const key = item.status || 'Needs review';
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    },
    { 'Needs review': 0, 'Auto-checked': 0, Verified: 0 }
  );

  const sortedEntries = [...entries].sort((a, b) => {
    const rA = RISK_ORDER[a.riskLevel] ?? 2;
    const rB = RISK_ORDER[b.riskLevel] ?? 2;
    if (rA !== rB) return rA - rB;
    return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
  });

  return (
    <div className="min-h-screen bg-[#FBF9FF]">
      <AppNavbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-8">
          <h1 className="text-2xl font-extrabold tracking-tight text-[#1E1147] sm:text-3xl">
            Verification Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#1E1147]/70">
            Upload AI-generated files for instant static analysis, then test and verify them.
          </p>
        </div>

        {/* Status Counts */}
        <section aria-label="Status summary" className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            { label: 'Needs review', count: counts['Needs review'], desc: 'Syntax error or possible issue found' },
            { label: 'Auto-checked', count: counts['Auto-checked'], desc: 'No known patterns found (not guaranteed correct)' },
            { label: 'Verified', count: counts.Verified, desc: 'Developer reviewed & confirmed' }
          ].map((stat) => (
            <div key={stat.label} className="rounded-2xl border border-[#E5DCFA] bg-white p-5 shadow-card">
              <div className="flex items-center justify-between">
                <StatusBadge status={stat.label} />
                <span className="text-2xl font-extrabold text-[#1E1147]">{stat.count}</span>
              </div>
              <p className="mt-2 text-xs font-medium text-[#1E1147]/65">{stat.desc}</p>
            </div>
          ))}
        </section>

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

        {/* Drag and Drop Batch Upload */}
        <section className="mb-8 rounded-2xl border border-[#E5DCFA] bg-white p-6 shadow-card">
          <h2 className="text-lg font-bold text-[#1E1147]">Upload AI-Generated Files</h2>
          <p className="mt-1 text-xs text-[#1E1147]/65">
            Drop up to 20 <span className="font-mono">.js, .jsx, .ts, .tsx</span> files (max 100 KB each). One entry is created per file.
          </p>

          <form onSubmit={handleBatchUpload} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="uploadProject" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#1E1147]/80">
                  Project Name
                </label>
                <input
                  id="uploadProject"
                  type="text"
                  required
                  value={uploadProject}
                  onChange={(e) => setUploadProject(e.target.value)}
                  placeholder="e.g. billing-api"
                  className="w-full rounded-xl border border-[#E5DCFA] px-3.5 py-2 text-sm text-[#1E1147] focus:border-[#6D3FE8] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="uploadTool" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#1E1147]/80">
                  AI Tool
                </label>
                <input
                  id="uploadTool"
                  type="text"
                  required
                  value={uploadTool}
                  onChange={(e) => setUploadTool(e.target.value)}
                  placeholder="e.g. Cursor, Copilot, Claude"
                  className="w-full rounded-xl border border-[#E5DCFA] px-3.5 py-2 text-sm text-[#1E1147] focus:border-[#6D3FE8] focus:outline-none"
                />
              </div>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                handleFilesAdded(e.dataTransfer.files);
              }}
              className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${
                dragActive ? 'border-[#6D3FE8] bg-[#F4F0FF]' : 'border-[#E5DCFA] bg-[#FBF9FF]'
              }`}
            >
              <p className="text-sm font-semibold text-[#1E1147]">
                Drag and drop files here, or{' '}
                <label className="cursor-pointer text-[#6D3FE8] underline">
                  browse
                  <input
                    type="file"
                    multiple
                    accept=".js,.jsx,.ts,.tsx"
                    onChange={(e) => handleFilesAdded(e.target.files)}
                    className="sr-only"
                  />
                </label>
              </p>
              {selectedFiles.length > 0 && (
                <p className="mt-2 text-xs font-medium text-[#5B2ED6]">
                  {selectedFiles.length} file(s) ready: {selectedFiles.map((f) => f.name).join(', ')}
                </p>
              )}
            </div>

            {uploading && (
              <div className="text-xs font-semibold text-[#6D3FE8]">
                Uploading {uploadProgress.done} of {uploadProgress.total}...
              </div>
            )}

            {failedFiles.length > 0 && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                <p className="font-bold">Failed / skipped files:</p>
                <ul className="mt-1 list-disc pl-4">
                  {failedFiles.map((f, idx) => (
                    <li key={`${f.name}-${idx}`}>
                      <span className="font-mono">{f.name}</span>: {f.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={uploading || selectedFiles.length === 0}
                className="btn-primary rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                {uploading ? 'Uploading...' : `Upload ${selectedFiles.length || ''} File(s)`}
              </button>
              {selectedFiles.length > 0 && !uploading && (
                <button
                  type="button"
                  onClick={() => setSelectedFiles([])}
                  className="rounded-xl border border-[#E5DCFA] bg-white px-4 py-2.5 text-sm font-semibold text-[#1E1147] hover:bg-[#F4F0FF]"
                >
                  Clear
                </button>
              )}
            </div>
          </form>
        </section>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* New Entry Form */}
          <section className="lg:col-span-5">
            <div className="rounded-2xl border border-[#E5DCFA] bg-white p-6 shadow-card">
              <h2 className="text-lg font-bold text-[#1E1147]">New Single Entry</h2>
              <p className="mt-1 text-xs text-[#1E1147]/65">
                Or paste a single AI-generated snippet manually.
              </p>

              <form onSubmit={handleCreate} className="mt-4 space-y-4">
                <div>
                  <label htmlFor="projectName" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#1E1147]/80">
                    Project Name
                  </label>
                  <input
                    id="projectName"
                    type="text"
                    required
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="e.g. billing-api"
                    className="w-full rounded-xl border border-[#E5DCFA] px-3.5 py-2 text-sm text-[#1E1147] placeholder:text-[#1E1147]/40 focus:border-[#6D3FE8] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="task" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#1E1147]/80">
                    Task
                  </label>
                  <input
                    id="task"
                    type="text"
                    required
                    value={task}
                    onChange={(e) => setTask(e.target.value)}
                    placeholder="e.g. Validate webhook signature"
                    className="w-full rounded-xl border border-[#E5DCFA] px-3.5 py-2 text-sm text-[#1E1147] placeholder:text-[#1E1147]/40 focus:border-[#6D3FE8] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="aiTool" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#1E1147]/80">
                    AI Tool
                  </label>
                  <input
                    id="aiTool"
                    type="text"
                    required
                    value={aiTool}
                    onChange={(e) => setAiTool(e.target.value)}
                    placeholder="e.g. Cursor, Copilot, Claude"
                    className="w-full rounded-xl border border-[#E5DCFA] px-3.5 py-2 text-sm text-[#1E1147] placeholder:text-[#1E1147]/40 focus:border-[#6D3FE8] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="code" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#1E1147]/80">
                    Generated Code
                  </label>
                  <textarea
                    id="code"
                    required
                    rows={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="Paste the AI-generated code here..."
                    className="w-full rounded-xl border border-[#E5DCFA] bg-[#FBF9FF] p-3 font-mono text-xs text-[#1E1147] placeholder:text-[#1E1147]/40 focus:border-[#6D3FE8] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={creating}
                  className="btn-primary w-full rounded-xl px-4 py-2.5 text-sm font-semibold"
                >
                  {creating ? 'Recording...' : 'Record Entry'}
                </button>
              </form>
            </div>
          </section>

          {/* Entry List (sorted High risk first) */}
          <section className="lg:col-span-7">
            <div className="rounded-2xl border border-[#E5DCFA] bg-white p-6 shadow-card">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[#1E1147]">Your Entries (High Risk First)</h2>
                <div className="flex items-center gap-3">
                  {selectedIds.length > 0 && (
                    <button
                      type="button"
                      disabled={bulkConfirming}
                      onClick={handleBulkConfirm}
                      className="btn-primary rounded-lg px-3 py-1.5 text-xs font-semibold"
                    >
                      {bulkConfirming ? 'Confirming...' : `Confirm Selected (${selectedIds.length})`}
                    </button>
                  )}
                  <span className="text-xs font-semibold text-[#1E1147]/60">{entries.length} total</span>
                </div>
              </div>

              {loading ? (
                <div className="py-12 text-center text-sm text-[#1E1147]/65">Loading entries...</div>
              ) : sortedEntries.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E5DCFA] bg-[#FBF9FF] px-4 py-10 text-center">
                  <p className="text-sm font-semibold text-[#1E1147]">No entries yet</p>
                  <p className="mt-1 text-xs text-[#1E1147]/65">
                    Upload files above or use the New Single Entry form.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-[#E5DCFA]">
                  {sortedEntries.map((entry) => (
                    <li key={entry._id} className="flex items-center gap-3 py-4 first:pt-0 last:pb-0">
                      {entry.status === 'Auto-checked' && (
                        <input
                          type="checkbox"
                          aria-label={`Select ${entry.projectName} ${entry.task}`}
                          checked={selectedIds.includes(entry._id)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedIds((prev) => [...prev, entry._id]);
                            } else {
                              setSelectedIds((prev) => prev.filter((id) => id !== entry._id));
                            }
                          }}
                          className="h-4 w-4 shrink-0 accent-[#6D3FE8]"
                        />
                      )}
                      <Link
                        to={`/entries/${entry._id}`}
                        className="group flex flex-1 flex-col gap-2 rounded-xl p-2 transition hover:bg-[#FBF9FF] sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[#1E1147] group-hover:text-[#6D3FE8]">
                              {entry.projectName}
                            </span>
                            <span className="rounded-md bg-[#F4F0FF] px-2 py-0.5 text-xs font-medium text-[#6D3FE8]">
                              {entry.aiTool}
                            </span>
                            <RiskBadge riskLevel={entry.riskLevel} />
                          </div>
                          <p className="mt-0.5 truncate text-sm text-[#1E1147]/75">{entry.task}</p>
                        </div>

                        <div className="flex items-center gap-3 self-start sm:self-center">
                          <StatusBadge status={entry.status} />
                          <span className="text-xs font-semibold text-[#6D3FE8] transition group-hover:translate-x-0.5">
                            Open →
                          </span>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
