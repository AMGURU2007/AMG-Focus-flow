import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { buildCsvTimesheet, pad2, parseBulkTasks } from './taskWindowEngine';

export { parseBulkTasks };

export async function exportMonthlyCsvTimesheet(workLogs = [], tracks = [], year, monthIndex) {
  const { csv, rowCount, totalMinutes } = buildCsvTimesheet(workLogs, tracks, year, monthIndex);
  const filename = `AMG_FocusFlow_Timesheet_${year}-${pad2(monthIndex + 1)}.csv`;
  const fileUri = `${FileSystem.cacheDirectory}${filename}`;

  await FileSystem.writeAsStringAsync(fileUri, csv, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'text/csv',
      dialogTitle: `Export ${filename}`,
      UTI: 'public.comma-separated-values-text',
    });
  }

  return { fileUri, filename, rowCount, totalMinutes, shared: canShare };
}

export async function exportWorkspaceJson(workspacePayload) {
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `AMG_FocusFlow_Backup_${stamp}.json`;
  const fileUri = `${FileSystem.cacheDirectory}${filename}`;

  await FileSystem.writeAsStringAsync(fileUri, JSON.stringify(workspacePayload, null, 2), {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'application/json',
      dialogTitle: 'Backup AMG Focus Flow Workspace',
      UTI: 'public.json',
    });
  }

  return { fileUri, filename, shared: canShare };
}

export async function importWorkspaceJson() {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return { canceled: true };
  }

  const asset = result.assets[0];
  const content = await FileSystem.readAsStringAsync(asset.uri, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const parsed = JSON.parse(content);
  const data = parsed?.data || parsed;
  if (!data || !Array.isArray(data.tracks)) {
    throw new Error('Selected file is not a valid AMG Focus Flow JSON backup.');
  }

  return {
    canceled: false,
    filename: asset.name,
    payload: parsed,
  };
}
