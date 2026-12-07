import { useMemo, useRef, useState } from 'react';
import { Check, RotateCcw, Table2 } from 'lucide-react';
import {
  EXCEL_STUDY_CASES,
  evaluateExcelCell,
  formatExcelDisplayValue,
  mergeCaseCellMap,
} from '../lib/excelEngine.ts';

interface InteractiveExcelWorkspaceProps {
  cellsByCase: Record<string, Record<string, string>>;
  onChange?: (nextCellsByCase: Record<string, Record<string, string>>) => void;
  readOnly?: boolean;
}

export function InteractiveExcelWorkspace({
  cellsByCase,
  onChange,
  readOnly = false,
}: InteractiveExcelWorkspaceProps) {
  const [activeCaseIndex, setActiveCaseIndex] = useState(0);
  const [selectedCell, setSelectedCell] = useState<string>('F2');
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState<string>('');
  const formulaInputRef = useRef<HTMLInputElement>(null);

  const activeCase = EXCEL_STUDY_CASES[activeCaseIndex] ?? EXCEL_STUDY_CASES[0];
  const caseCells = cellsByCase[activeCase.id] ?? {};

  const mergedCellMap = useMemo(
    () => mergeCaseCellMap(activeCase, caseCells),
    [activeCase, caseCells]
  );

  const handleSelectCase = (idx: number) => {
    setEditingCell(null);
    setActiveCaseIndex(idx);
    const nextCase = EXCEL_STUDY_CASES[idx];
    if (nextCase?.tasks[0]) {
      setSelectedCell(nextCase.tasks[0].cell);
    }
  };

  const activeTemplate = activeCase.initialGrid[selectedCell];
  const isSelectedReadOnly = readOnly || Boolean(activeTemplate?.readOnly);
  const activeRawValue = mergedCellMap[selectedCell] ?? '';

  const commitValue = (cellRef: string, val: string) => {
    if (readOnly || activeCase.initialGrid[cellRef]?.readOnly || !onChange) return;
    onChange({
      ...cellsByCase,
      [activeCase.id]: {
        ...(cellsByCase[activeCase.id] ?? {}),
        [cellRef]: val,
      },
    });
  };

  const startEditing = (cellRef: string, initialText?: string) => {
    if (readOnly || activeCase.initialGrid[cellRef]?.readOnly) return;
    setSelectedCell(cellRef);
    setEditingCell(cellRef);
    setDraftValue(initialText !== undefined ? initialText : (mergedCellMap[cellRef] ?? ''));
  };

  const moveSelection = (fromCell: string, dir: 'up' | 'down' | 'left' | 'right') => {
    const match = /^([A-Z]+)(\d+)$/.exec(fromCell);
    if (!match) return;
    const colIdx = activeCase.columns.indexOf(match[1]);
    const rowNum = parseInt(match[2], 10);
    if (colIdx === -1) return;

    let nextCol = colIdx;
    let nextRow = rowNum;
    if (dir === 'up') nextRow = Math.max(1, rowNum - 1);
    if (dir === 'down') nextRow = Math.min(activeCase.rowCount, rowNum + 1);
    if (dir === 'left') nextCol = Math.max(0, colIdx - 1);
    if (dir === 'right') nextCol = Math.min(activeCase.columns.length - 1, colIdx + 1);

    setSelectedCell(`${activeCase.columns[nextCol]}${nextRow}`);
  };

  const finishEditing = (moveDirection?: 'down' | 'right') => {
    if (editingCell) {
      commitValue(editingCell, draftValue);
      const current = editingCell;
      setEditingCell(null);
      if (moveDirection) {
        moveSelection(current, moveDirection);
      }
    }
  };

  const handleInsertFunctionSnippet = (snippet: string) => {
    if (isSelectedReadOnly) return;
    if (editingCell === selectedCell) {
      setDraftValue(snippet);
    } else {
      startEditing(selectedCell, snippet);
    }
    setTimeout(() => {
      formulaInputRef.current?.focus();
    }, 10);
  };

  const handleResetCurrentCase = () => {
    if (readOnly || !onChange) return;
    onChange({
      ...cellsByCase,
      [activeCase.id]: {},
    });
    setEditingCell(null);
  };

  const totalFormulasOverall = EXCEL_STUDY_CASES.reduce((acc, sc) => {
    const map = mergeCaseCellMap(sc, cellsByCase[sc.id] ?? {});
    return (
      acc +
      sc.tasks.filter((t) => (map[t.cell] ?? '').trim().startsWith('=')).length
    );
  }, 0);

  const totalTasksOverall = EXCEL_STUDY_CASES.reduce(
    (acc, sc) => acc + sc.tasks.length,
    0
  );

  return (
    <div className="space-y-4">
      {/* Study Case Switcher Strip */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Table2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Tes Praktik Excel Interaktif — 5 Study Case Keuangan Rumah Sakit
              </h3>
              <p className="text-xs text-slate-500">
                Kerjakan seluruh 5 study case menggunakan rumus Excel diawali{' '}
                <span className="font-mono font-semibold text-slate-700">=</span> · Total rumus terisi:{' '}
                <span className="font-mono font-semibold text-emerald-700">
                  {totalFormulasOverall}/{totalTasksOverall}
                </span>
              </p>
            </div>
          </div>

          {!readOnly && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleInsertFunctionSnippet('=SUM(')}
                disabled={isSelectedReadOnly}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 whitespace-nowrap"
              >
                =SUM
              </button>
              <button
                type="button"
                onClick={() => handleInsertFunctionSnippet('=AVERAGE(')}
                disabled={isSelectedReadOnly}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 whitespace-nowrap"
              >
                =AVERAGE
              </button>
              <button
                type="button"
                onClick={() => handleInsertFunctionSnippet('=IF(')}
                disabled={isSelectedReadOnly}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 whitespace-nowrap"
              >
                =IF
              </button>
              <button
                type="button"
                onClick={() => handleInsertFunctionSnippet('=MAX(')}
                disabled={isSelectedReadOnly}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 whitespace-nowrap"
              >
                =MAX
              </button>
              <button
                type="button"
                onClick={() => handleInsertFunctionSnippet('=MIN(')}
                disabled={isSelectedReadOnly}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 whitespace-nowrap"
              >
                =MIN
              </button>
              <button
                type="button"
                onClick={handleResetCurrentCase}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Kasus
              </button>
            </div>
          )}
        </div>

        {/* 5 Study Case Tabs */}
        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1 sm:grid-cols-5">
          {EXCEL_STUDY_CASES.map((sc, idx) => {
            const map = mergeCaseCellMap(sc, cellsByCase[sc.id] ?? {});
            const filledCount = sc.tasks.filter((t) =>
              (map[t.cell] ?? '').trim().startsWith('=')
            ).length;
            const isActive = idx === activeCaseIndex;

            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => handleSelectCase(idx)}
                className={`rounded-md px-3 py-2 text-left transition-colors ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span>Study Case {sc.number}</span>
                  <span className="font-mono text-emerald-700">
                    {filledCount}/{sc.tasks.length}
                  </span>
                </div>
                <div className="mt-0.5 truncate text-[11px] text-slate-500">
                  {sc.title}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Interactive Spreadsheet Grid + Case Tasks */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 items-start">
        <div className="xl:col-span-8 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5">
            <div className="text-xs font-semibold text-slate-900">
              Study Case {activeCase.number}: {activeCase.title}
            </div>
            <div className="text-[11px] text-slate-500">{activeCase.subtitle}</div>
          </div>

          {/* Excel Formula Bar */}
          <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50/60 px-3 py-2">
            <div className="flex h-8 w-14 shrink-0 items-center justify-center rounded border border-slate-300 bg-white font-mono text-xs font-semibold text-slate-800">
              {selectedCell}
            </div>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center font-mono text-xs font-bold italic text-emerald-700">
              fx
            </div>
            <input
              ref={formulaInputRef}
              type="text"
              value={editingCell === selectedCell ? draftValue : activeRawValue}
              readOnly={isSelectedReadOnly}
              onFocus={() => {
                if (!isSelectedReadOnly && editingCell !== selectedCell) {
                  startEditing(selectedCell);
                }
              }}
              onChange={(e) => {
                if (isSelectedReadOnly) return;
                if (editingCell !== selectedCell) {
                  setEditingCell(selectedCell);
                }
                setDraftValue(e.target.value);
                commitValue(selectedCell, e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  finishEditing('down');
                } else if (e.key === 'Escape') {
                  setEditingCell(null);
                }
              }}
              placeholder={
                isSelectedReadOnly
                  ? 'Sel terkunci (data referensi soal)'
                  : 'Ketik rumus Excel diawali ='
              }
              className="h-8 w-full rounded border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 focus:border-emerald-600 focus:outline-none read-only:bg-slate-100 read-only:text-slate-500"
            />
          </div>

          {/* Grid Table */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs select-none">
              <thead>
                <tr className="bg-slate-100 text-slate-600">
                  <th className="w-10 border-b border-r border-slate-200 py-1.5 text-center font-mono font-medium">
                    #
                  </th>
                  {activeCase.columns.map((col) => (
                    <th
                      key={col}
                      className={`border-b border-r border-slate-200 px-2 py-1.5 text-center font-mono font-semibold ${
                        selectedCell.startsWith(col) ? 'bg-emerald-50 text-emerald-800' : ''
                      }`}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: activeCase.rowCount }, (_, rIdx) => {
                  const rowNum = rIdx + 1;
                  return (
                    <tr key={rowNum} className="h-9">
                      <td className="border-b border-r border-slate-200 bg-slate-50 text-center font-mono text-[11px] font-medium text-slate-500">
                        {rowNum}
                      </td>
                      {activeCase.columns.map((col) => {
                        const cellRef = `${col}${rowNum}`;
                        const tpl = activeCase.initialGrid[cellRef];
                        const isSelected = selectedCell === cellRef;
                        const isEditing = editingCell === cellRef;
                        const isTarget = tpl?.highlight === 'target';
                        const isHeader = tpl?.highlight === 'header';
                        const isLocked = readOnly || Boolean(tpl?.readOnly);

                        const evaluated = evaluateExcelCell(
                          cellRef,
                          mergedCellMap,
                          activeCase.initialGrid
                        );
                        const displayStr = formatExcelDisplayValue(evaluated, tpl?.format);
                        const isErrorVal =
                          typeof evaluated === 'string' && evaluated.startsWith('#');

                        let bgClass = 'bg-white';
                        if (isHeader) bgClass = 'bg-slate-100/90 text-slate-800';
                        else if (isTarget) bgClass = 'bg-emerald-50/60';
                        else if (tpl?.readOnly) bgClass = 'bg-slate-50/40';

                        return (
                          <td
                            key={cellRef}
                            tabIndex={0}
                            onClick={() => {
                              if (editingCell && editingCell !== cellRef) {
                                finishEditing();
                              }
                              setSelectedCell(cellRef);
                            }}
                            onDoubleClick={() => startEditing(cellRef)}
                            onKeyDown={(e) => {
                              if (isEditing) return;
                              if (e.key === 'ArrowUp') {
                                e.preventDefault();
                                moveSelection(cellRef, 'up');
                              } else if (e.key === 'ArrowDown') {
                                e.preventDefault();
                                moveSelection(cellRef, 'down');
                              } else if (e.key === 'ArrowLeft') {
                                e.preventDefault();
                                moveSelection(cellRef, 'left');
                              } else if (e.key === 'ArrowRight' || e.key === 'Tab') {
                                e.preventDefault();
                                moveSelection(cellRef, 'right');
                              } else if (e.key === 'Enter' || e.key === 'F2') {
                                e.preventDefault();
                                startEditing(cellRef);
                              } else if (e.key === 'Backspace' || e.key === 'Delete') {
                                if (!isLocked) {
                                  e.preventDefault();
                                  commitValue(cellRef, '');
                                }
                              } else if (
                                !isLocked &&
                                e.key.length === 1 &&
                                !e.ctrlKey &&
                                !e.metaKey
                              ) {
                                e.preventDefault();
                                startEditing(cellRef, e.key);
                              }
                            }}
                            className={`relative min-w-[105px] max-w-[190px] border-b border-r border-slate-200 px-2.5 py-1.5 outline-none transition-colors ${bgClass} ${
                              isSelected ? 'ring-2 ring-inset ring-emerald-600 z-10' : ''
                            } ${isLocked ? 'cursor-default' : 'cursor-cell'}`}
                          >
                            {isEditing ? (
                              <input
                                type="text"
                                autoFocus
                                value={draftValue}
                                onChange={(e) => setDraftValue(e.target.value)}
                                onBlur={() => finishEditing()}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    finishEditing('down');
                                  } else if (e.key === 'Tab') {
                                    e.preventDefault();
                                    finishEditing('right');
                                  } else if (e.key === 'Escape') {
                                    e.preventDefault();
                                    setEditingCell(null);
                                  }
                                }}
                                className="h-full w-full bg-white font-mono text-xs text-slate-900 outline-none"
                              />
                            ) : (
                              <div
                                className={`truncate font-mono ${
                                  tpl?.bold ? 'font-semibold text-slate-900' : 'text-slate-700'
                                } ${
                                  tpl?.align === 'right'
                                    ? 'text-right'
                                    : tpl?.align === 'center'
                                      ? 'text-center'
                                      : 'text-left'
                                } ${isErrorVal ? 'font-semibold text-red-600' : ''}`}
                                title={
                                  mergedCellMap[cellRef]?.startsWith('=')
                                    ? `Rumus: ${mergedCellMap[cellRef]}`
                                    : displayStr
                                }
                              >
                                {displayStr || (isTarget && !readOnly ? 'Isi rumus...' : '')}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Study Case Task Checklist */}
        <div className="xl:col-span-4 rounded-xl border border-slate-200 bg-white p-4">
          <h4 className="text-sm font-semibold text-slate-900">
            Target Sel Study Case {activeCase.number}
          </h4>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Klik item di bawah untuk langsung memilih sel pada tabel.
          </p>

          <div className="mt-3 max-h-[380px] overflow-y-auto divide-y divide-slate-100">
            {activeCase.tasks.map((spec) => {
              const raw = (mergedCellMap[spec.cell] ?? '').trim();
              const hasFormula = raw.startsWith('=');
              const val = evaluateExcelCell(spec.cell, mergedCellMap, activeCase.initialGrid);
              const hasError = typeof val === 'string' && val.startsWith('#');

              return (
                <button
                  key={`${activeCase.id}-${spec.cell}`}
                  type="button"
                  onClick={() => setSelectedCell(spec.cell)}
                  className={`flex w-full items-start justify-between gap-3 py-2 text-left transition-colors hover:bg-slate-50 px-2 rounded-lg ${
                    selectedCell === spec.cell ? 'bg-emerald-50/70' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-emerald-700">
                        {spec.cell}
                      </span>
                      <span className="text-xs font-medium text-slate-800 truncate">
                        {spec.label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                      {spec.description}
                    </p>
                  </div>
                  <div className="shrink-0 pt-0.5">
                    {hasFormula && !hasError ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                        <Check className="h-3.5 w-3.5" />
                        Rumus
                      </span>
                    ) : (
                      <span className="font-mono text-[11px] text-slate-400">
                        {spec.points} pt
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
            <button
              type="button"
              disabled={activeCaseIndex === 0}
              onClick={() => handleSelectCase(Math.max(0, activeCaseIndex - 1))}
              className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Kasus Sebelumnya
            </button>
            <button
              type="button"
              disabled={activeCaseIndex === EXCEL_STUDY_CASES.length - 1}
              onClick={() =>
                handleSelectCase(Math.min(EXCEL_STUDY_CASES.length - 1, activeCaseIndex + 1))
              }
              className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40"
            >
              Kasus Berikutnya
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
