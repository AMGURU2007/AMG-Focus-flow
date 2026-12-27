/**
 * Strictly Offline Note Export & Native OS Share Sheet
 * Exports locally as PDF, Notepad (.txt), or Word-compatible (.doc) HTML.
 * NEVER generates cloud or web share links.
 */
import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

function safeSlug(title) {
  const cleaned = String(title || 'AMG_Note')
    .replace(/[^a-zA-Z0-9-_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return cleaned || 'AMG_Note';
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildRichHtml(title, content, meta = '') {
  const bodyHtml = escapeHtml(content || '')
    .split('\n')
    .map((line) => (line.trim() ? `<p>${line}</p>` : '<br/>'))
    .join('\n');
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
  body { font-family: Arial, sans-serif; padding: 32px; color: #1E222B; line-height: 1.55; }
  h1 { color: #FF5A36; margin-bottom: 4px; font-size: 22px; }
  .meta { color: #64748B; font-size: 12px; margin-bottom: 20px; border-bottom: 1px solid #E2E8F0; padding-bottom: 10px; }
  p { margin: 0 0 8px 0; font-size: 14px; }
  .footer { margin-top: 32px; color: #94A3B8; font-size: 11px; border-top: 1px solid #E2E8F0; padding-top: 8px; }
</style>
</head>
<body>
  <h1>${escapeHtml(title || 'Untitled Note')}</h1>
  <div class="meta">${escapeHtml(meta || 'AMG Focus Flow · Offline Notebook')}</div>
  ${bodyHtml}
  <div class="footer">Exported offline from AMG Focus Flow · Developed by Guruprasath A M</div>
</body>
</html>`;
}

export async function exportNoteAsPdf(note) {
  const meta = `Mode: ${note.mode === 'HINTS' ? 'Key Hints Only' : 'Full Notes'} · Page ${note.page_number || 1}`;
  const html = buildRichHtml(note.title, note.content, meta);
  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `Share ${note.title || 'Note'} (PDF)`,
      UTI: 'com.adobe.pdf',
    });
  }
  return { uri, format: 'pdf', shared: canShare };
}

export async function exportNoteAsTxt(note) {
  const filename = `${safeSlug(note.title)}.txt`;
  const fileUri = `${FileSystem.cacheDirectory}${filename}`;
  const body = `${note.title || 'Untitled Note'}\n${'='.repeat(32)}\n\n${note.content || ''}\n\n— Exported offline from AMG Focus Flow\n`;
  await FileSystem.writeAsStringAsync(fileUri, body, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'text/plain',
      dialogTitle: `Share ${filename}`,
      UTI: 'public.plain-text',
    });
  }
  return { uri: fileUri, filename, format: 'txt', shared: canShare };
}

export async function exportNoteAsWordDoc(note) {
  const filename = `${safeSlug(note.title)}.doc`;
  const fileUri = `${FileSystem.cacheDirectory}${filename}`;
  const meta = `Mode: ${note.mode === 'HINTS' ? 'Key Hints Only' : 'Full Notes'} · Page ${note.page_number || 1}`;
  const html = buildRichHtml(note.title, note.content, meta);
  await FileSystem.writeAsStringAsync(fileUri, html, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'application/msword',
      dialogTitle: `Share ${filename}`,
      UTI: 'com.microsoft.word.doc',
    });
  }
  return { uri: fileUri, filename, format: 'doc', shared: canShare };
}
