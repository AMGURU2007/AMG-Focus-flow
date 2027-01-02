/**
 * Tier 1 Pure-JS Voice Intent Parser (<2 ms, Unicode-safe).
 * Classifies cleaned text into: 'Task' | 'Action Item' | 'Voice Note' | 'Reminder'.
 */
import { devBus } from '../../dev/devBus';
import { cleanVoiceTranscript } from './voiceCleaner';

const L = '(?:^|[\\s,.;:!?()\\-])';
const R = '(?=$|[\\s,.;:!?()\\-])';

const REMINDER_RE = new RegExp(
  `${L}(?:remind\\s+me|set\\s+(?:a\\s+)?reminder|reminder|don'?t\\s+forget|wake\\s+me|alert\\s+me|ping\\s+me|remind\\s+pannu|ஞாபகப்படுத்து|நினைவூட்டு|याद\\s+दिला(?:ना|ओ|दो))${R}`,
  'iu'
);

const ACTION_ITEM_RE = new RegExp(
  `${L}(?:action\\s+item|action:|follow\\s+up|send\\s+(?:the\\s+|an?\\s+)?(?:email|mail|deck|minutes|update|invoice|report|slides)|reply\\s+to|share\\s+with|schedule\\s+(?:a\\s+)?(?:1:1|sync|standup|meeting|call)|after\\s+the\\s+meeting|client\\s+deliverable|mail\\s+to|email\\s+to)${R}`,
  'iu'
);

const VOICE_NOTE_RE = new RegExp(
  `${L}(?:note\\s+to\\s+self|voice\\s+note|idea:|journal:|reflection:|thought:|lecture\\s+note|remember\\s+that\\s+idea|today\\s+i\\s+learned)${R}`,
  'iu'
);

const TASK_VERB_RE = new RegExp(
  `${L}(?:call|submit|finish|complete|prepare|study|revise|buy|pay|fix|review|book|upload|write|draft|read|pack|clean|check|update|practice|complete|solve|build|deploy|pick\\s+up|drop\\s+off|pannanum|mudikanum|padikanum|vaanganum|படிக்கணும்|முடிக்கணும்|பண்ணணும்|அனுப்பு|வாங்கணும்|करना\\s+है|पढ़ना\\s+है|लेनी\\s+है|जमा\\s+करना|खरीदना|पूरा\\s+करना)${R}`,
  'iu'
);

export function parseVoiceIntent(text = '', temporal = {}) {
  const clean = String(text || '').trim();
  if (!clean) return 'Voice Note';

  if (REMINDER_RE.test(clean)) return 'Reminder';
  if (ACTION_ITEM_RE.test(clean)) return 'Action Item';
  if (VOICE_NOTE_RE.test(clean)) return 'Voice Note';

  const wordCount = clean.split(/\s+/).filter(Boolean).length;
  const sentenceCount = clean.split(/[.!?]+/).filter((s) => s.trim().length > 2).length;

  // Long multi-sentence dictations default to Voice Note unless an explicit reminder/action cue fired above
  if (sentenceCount >= 2 && wordCount >= 16) return 'Voice Note';

  if (TASK_VERB_RE.test(clean)) return 'Task';
  if (wordCount <= 14 && (temporal?.dueDate || temporal?.dueTime)) return 'Task';

  return 'Voice Note';
}

/**
 * Full Tier 1 pipeline: clean transcript + classify intent + emit `voice.clean` to devBus.
 */
export function processVoiceTranscript(rawText = '', options = {}) {
  const result = cleanVoiceTranscript(rawText, options);
  const intent = parseVoiceIntent(result.cleaned, {
    dueDate: result.dueDate,
    dueTime: result.dueTime,
  });
  if (result.raw) {
    devBus.emit('voice.clean', {
      raw: result.raw,
      cleaned: result.cleaned,
      intent,
    });
  }
  return {
    ...result,
    intent,
  };
}
