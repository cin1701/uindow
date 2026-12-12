import React, { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { GeneratedFile } from '../types/rustConfig';

interface SyntaxCodeProps {
  file: GeneratedFile;
}

const RUST_KEYWORDS = new Set([
  'use',
  'pub',
  'struct',
  'impl',
  'fn',
  'let',
  'mut',
  'if',
  'else',
  'for',
  'in',
  'while',
  'loop',
  'continue',
  'return',
  'mod',
  'const',
  'unsafe',
  'as',
  'true',
  'false',
  'Ok',
  'Err',
  'Some',
  'None',
  'Self',
  'self',
]);

const RUST_TYPES = new Set([
  'u8',
  'u32',
  'u64',
  'usize',
  'f32',
  'f64',
  'bool',
  'String',
  'str',
  'Vec',
  'Option',
  'Result',
  'Duration',
  'Instant',
  'Networks',
  'System',
  'TrayIcon',
  'Menu',
  'MenuItem',
  'CheckMenuItem',
  'Icon',
  'NetworkSampler',
  'SpeedMeterApp',
  'TrayController',
  'MIB_IF_TABLE2',
  'MIB_IF_ROW2',
]);

function renderRustLine(line: string): React.ReactNode {
  const commentIdx = line.indexOf('//');
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

  const tokens: React.ReactNode[] = [];
  const regex = /("(?:[^"\\]|\\.)*")|(#!?\[[^\]]*\])|\b([A-Za-z_][A-Za-z0-9_]*)\b|(\d+(?:\.\d+)?)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(codePart)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(codePart.slice(lastIndex, match.index));
    }
    const [full, strLit, attrLit, identLit, numLit] = match;
    if (strLit) {
      tokens.push(
        <span key={match.index} className="text-emerald-300">
          {strLit}
        </span>
      );
    } else if (attrLit) {
      tokens.push(
        <span key={match.index} className="text-amber-300">
          {attrLit}
        </span>
      );
    } else if (identLit) {
      if (RUST_KEYWORDS.has(identLit)) {
        tokens.push(
          <span key={match.index} className="text-sky-300 font-medium">
            {identLit}
          </span>
        );
      } else if (RUST_TYPES.has(identLit)) {
        tokens.push(
          <span key={match.index} className="text-teal-300">
            {identLit}
          </span>
        );
      } else {
        tokens.push(identLit);
      }
    } else if (numLit) {
      tokens.push(
        <span key={match.index} className="text-orange-300">
          {numLit}
        </span>
      );
    } else {
      tokens.push(full);
    }
    lastIndex = match.index + full.length;
  }

  if (lastIndex < codePart.length) {
    tokens.push(codePart.slice(lastIndex));
  }

  if (commentPart) {
    tokens.push(
      <span key="comment" className="text-slate-500 italic">
        {commentPart}
      </span>
    );
  }

  return tokens.length > 0 ? tokens : ' ';
}

function renderTomlLine(line: string): React.ReactNode {
  const trimmed = line.trim();
  if (trimmed.startsWith('#')) {
    return <span className="text-slate-500 italic">{line}</span>;
  }
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    return <span className="text-sky-300 font-medium">{line}</span>;
  }
  const eqIdx = line.indexOf('=');
  if (eqIdx > 0) {
    return (
      <>
        <span className="text-teal-300">{line.slice(0, eqIdx)}</span>
        <span className="text-slate-400">=</span>
        <span className="text-emerald-300">{line.slice(eqIdx + 1)}</span>
      </>
    );
  }
  return line || ' ';
}

function renderYamlLine(line: string): React.ReactNode {
  const trimmed = line.trim();
  if (trimmed.startsWith('#')) {
    return <span className="text-slate-500 italic">{line}</span>;
  }
  const colonIdx = line.indexOf(':');
  if (colonIdx > 0) {
    const keyPart = line.slice(0, colonIdx);
    const valPart = line.slice(colonIdx + 1);
    return (
      <>
        <span className="text-sky-300">{keyPart}</span>
        <span className="text-slate-400">:</span>
        <span className="text-emerald-300">{valPart}</span>
      </>
    );
  }
  return line || ' ';
}

export const SyntaxCode: React.FC<SyntaxCodeProps> = ({ file }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadSingle = () => {
    const fileName = file.path.split('/').pop() || 'file.txt';
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const lines = file.content.split('\n');

  return (
    <div className="border border-slate-200 rounded-lg overflow-hidden bg-slate-950 text-slate-200">
      <div className="flex items-center justify-between gap-4 px-4 py-2.5 bg-slate-900 border-b border-slate-800">
        <div className="min-w-0 flex items-center gap-3">
          <span className="font-mono text-xs font-medium text-slate-100 whitespace-nowrap">
            {file.path}
          </span>
          <span className="text-xs text-slate-400 truncate hidden sm:inline">
            · {file.description}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadSingle}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-400" />
            <span>Tải tệp</span>
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span>Đã sao chép</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-400" />
                <span>Sao chép</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto max-h-[540px] overflow-y-auto p-4 font-mono text-[12.5px] leading-6">
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, idx) => (
              <tr key={idx} className="hover:bg-slate-900/60">
                <td className="select-none pr-4 text-right text-slate-600 tabular-nums w-10 align-top">
                  {idx + 1}
                </td>
                <td className="whitespace-pre text-slate-200">
                  {file.language === 'rust'
                    ? renderRustLine(line)
                    : file.language === 'toml'
                      ? renderTomlLine(line)
                      : file.language === 'yaml'
                        ? renderYamlLine(line)
                        : line || ' '}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
