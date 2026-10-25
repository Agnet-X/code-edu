// Format lesson content (Markdown, plain text, or HTML) into beautifully styled HTML
export function formatLessonContent(rawContent: string): string {
  if (!rawContent || !rawContent.trim()) {
    return '<div class="p-6 text-center text-slate-500 text-sm">محتوى الدرس قيد التحديث من قبل المدرب.</div>';
  }

  // 1. Normalize line endings
  let text = rawContent.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // Check if content already contains extensive structural HTML tags
  const hasExtensiveHtml = /<(div|table|section|article)\b/i.test(text);
  if (hasExtensiveHtml) {
    // If it's already full HTML, ensure basic paragraph styling
    return text;
  }

  // 2. Intelligent separation of merged points:
  // If text contains " 2. ", " 3. ", etc. stuck after punctuation without a newline, split it!
  text = text.replace(/([.!?؛:\)\]])\s*(\d+[\.\)]\s+[\u0600-\u06FFa-zA-Z])/g, '$1\n\n$2');
  
  // Also split major Arabic lesson headers if they are stuck together (e.g. "الدرس الثاني:", "أولاً:", "ثانياً:")
  text = text.replace(/([.!?؛:\)\]])\s*(الدرس\s+(?:الأول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر|الحادي\s+عشر|الثاني\s+عشر)[\s:])/g, '$1\n\n$2');
  text = text.replace(/([.!?؛:\)\]])\s*((?:أولاً|ثانياً|ثالثاً|رابعاً|خامساً)[:\s])/g, '$1\n\n$2');

  // 3. Extract code blocks first to protect them from markdown parsing
  const codeBlocks: string[] = [];
  text = text.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
    const placeholder = `__CODE_BLOCK_${codeBlocks.length}__`;
    const escapedCode = code
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    codeBlocks.push(
      `<div class="my-5 rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 shadow-xl">
        <div class="flex items-center justify-between px-4 py-2 bg-slate-900/90 border-b border-slate-800 text-xs text-slate-400 font-mono">
          <span>${lang || 'code'}</span>
          <span class="text-[10px] text-slate-500">محرر الأكواد</span>
        </div>
        <pre class="p-4 text-xs sm:text-sm font-mono text-emerald-400 overflow-x-auto leading-relaxed" dir="ltr"><code>${escapedCode}</code></pre>
      </div>`
    );
    return placeholder;
  });

  // 4. Split into paragraphs by blank lines
  const rawBlocks = text.split(/\n\s*\n/);
  const formattedBlocks: string[] = [];

  for (const block of rawBlocks) {
    const trimmed = block.trim();
    if (!trimmed) continue;

    // Check for code block placeholder
    if (trimmed.startsWith('__CODE_BLOCK_') && trimmed.endsWith('__')) {
      const index = parseInt(trimmed.replace('__CODE_BLOCK_', '').replace('__', ''), 10);
      if (!isNaN(index) && codeBlocks[index]) {
        formattedBlocks.push(codeBlocks[index]);
        continue;
      }
    }

    // Horizontal Divider: --- or ___
    if (/^[-_*]{3,}$/.test(trimmed)) {
      formattedBlocks.push('<hr class="border-0 h-px bg-gradient-to-r from-transparent via-slate-700 to-transparent my-6" />');
      continue;
    }

    // Headings
    if (trimmed.startsWith('# ')) {
      const headingText = formatInline(trimmed.substring(2));
      formattedBlocks.push(
        `<h2 class="text-xl sm:text-2xl font-black text-indigo-400 mt-6 mb-3 pb-2.5 border-b border-indigo-500/20 flex items-center gap-2">
          <span class="w-2.5 h-6 rounded-full bg-indigo-500 inline-block shrink-0"></span>
          <span>${headingText}</span>
        </h2>`
      );
      continue;
    }

    if (trimmed.startsWith('## ')) {
      const headingText = formatInline(trimmed.substring(3));
      formattedBlocks.push(
        `<h3 class="text-lg sm:text-xl font-bold text-white mt-5 mb-2.5 flex items-center gap-2">
          <span class="w-2 h-5 rounded-full bg-indigo-400/80 inline-block shrink-0"></span>
          <span>${headingText}</span>
        </h3>`
      );
      continue;
    }

    if (trimmed.startsWith('### ')) {
      const headingText = formatInline(trimmed.substring(4));
      formattedBlocks.push(
        `<h4 class="text-base sm:text-lg font-bold text-slate-200 mt-4 mb-2 flex items-center gap-2">
          <span class="w-1.5 h-4 rounded-full bg-slate-500 inline-block shrink-0"></span>
          <span>${headingText}</span>
        </h4>`
      );
      continue;
    }

    // Major Arabic Section headers (e.g. "الدرس الأول: ...", "أولاً: ...")
    if (/^(الدرس\s+(?:الأول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر|الحادي\s+عشر|الثاني\s+عشر)|أولاً|ثانياً|ثالثاً|رابعاً|خامساً)[:\s]/i.test(trimmed)) {
      const parts = trimmed.split('\n');
      const headerLine = formatInline(parts[0]);
      const rest = parts.slice(1).join('\n');
      
      let html = `<div class="mt-6 mb-3 p-4 rounded-2xl bg-indigo-950/40 border border-indigo-500/30 flex items-center gap-3">
        <div class="w-3 h-3 rounded-full bg-indigo-400 shadow-lg shadow-indigo-500/50"></div>
        <h3 class="text-base sm:text-lg font-extrabold text-indigo-200 tracking-wide">${headerLine}</h3>
      </div>`;

      if (rest.trim()) {
        const restLines = rest.split('\n').map(l => formatInline(l)).join('<br />');
        html += `<div class="text-slate-300 leading-relaxed text-sm sm:text-base space-y-2 pr-2">${restLines}</div>`;
      }
      formattedBlocks.push(html);
      continue;
    }

    // Callout / Note box: starts with > or "ملاحظة:" or "💡" or "تنبيه:"
    if (trimmed.startsWith('> ') || /^(ملاحظة|تنبيه|معلومة|هام|إرشاد)[:\s]/i.test(trimmed) || trimmed.startsWith('💡') || trimmed.startsWith('⚠️')) {
      const cleanContent = trimmed.replace(/^>\s*/, '').replace(/^(ملاحظة|تنبيه|معلومة|هام|إرشاد)[:\s]*/i, '').replace(/^[💡⚠️]\s*/, '');
      const formattedNote = cleanContent.split('\n').map(line => formatInline(line)).join('<br />');
      formattedBlocks.push(
        `<div class="my-4 p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-sm leading-relaxed flex items-start gap-3 shadow-lg shadow-amber-500/5">
          <div class="p-2 rounded-xl bg-amber-500/20 text-amber-300 shrink-0 mt-0.5">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div class="flex-1 space-y-1">
            <div class="font-bold text-amber-300 text-xs sm:text-sm">إضاءة تعليمية وملاحظة هامة:</div>
            <div>${formattedNote}</div>
          </div>
        </div>`
      );
      continue;
    }

    // Numbered list items (e.g. "1. item\n2. item")
    if (/^\d+[\.\)]\s+/.test(trimmed)) {
      const lines = trimmed.split('\n');
      const isAllNumbered = lines.every(l => !l.trim() || /^\d+[\.\)]\s+/.test(l.trim()));
      
      if (isAllNumbered) {
        const listItems = lines
          .filter(l => l.trim())
          .map(l => {
            const match = l.trim().match(/^(\d+)[\.\)]\s+(.*)$/);
            if (match) {
              const num = match[1];
              const content = formatInline(match[2]);
              return `<li class="flex items-start gap-3 py-1.5">
                <span class="w-6 h-6 rounded-lg bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 text-xs font-bold font-mono flex items-center justify-center shrink-0 mt-0.5 shadow-sm">${num}</span>
                <span class="text-slate-300 leading-relaxed text-sm sm:text-base">${content}</span>
              </li>`;
            }
            return `<li class="text-slate-300 text-sm sm:text-base">${formatInline(l)}</li>`;
          })
          .join('\n');

        formattedBlocks.push(`<ol class="space-y-2 my-3 list-none pr-0">${listItems}</ol>`);
        continue;
      }
    }

    // Bullet list items (e.g. "- item\n* item\n• item")
    if (/^[-*•]\s+/.test(trimmed)) {
      const lines = trimmed.split('\n');
      const isAllBullets = lines.every(l => !l.trim() || /^[-*•]\s+/.test(l.trim()));
      
      if (isAllBullets) {
        const listItems = lines
          .filter(l => l.trim())
          .map(l => {
            const content = formatInline(l.trim().replace(/^[-*•]\s+/, ''));
            return `<li class="flex items-start gap-3 py-1">
              <span class="w-2 h-2 rounded-full bg-indigo-400 mt-2 shrink-0 shadow-sm shadow-indigo-500/50"></span>
              <span class="text-slate-300 leading-relaxed text-sm sm:text-base">${content}</span>
            </li>`;
          })
          .join('\n');

        formattedBlocks.push(`<ul class="space-y-1.5 my-3 list-none pr-0">${listItems}</ul>`);
        continue;
      }
    }

    // Standard paragraph with line breaks preserved
    const lines = trimmed.split('\n');
    const formattedLines = lines.map(line => {
      // Check for inline bullet inside paragraph
      if (/^[-*•]\s+/.test(line.trim())) {
        return `<span class="inline-flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-indigo-400 inline-block"></span> ${formatInline(line.trim().replace(/^[-*•]\s+/, ''))}</span>`;
      }
      // Check for numbered item inside paragraph
      const numMatch = line.trim().match(/^(\d+)[\.\)]\s+(.*)$/);
      if (numMatch) {
        return `<span class="inline-flex items-center gap-2 font-semibold text-white"><span class="px-1.5 py-0.5 rounded bg-indigo-900/60 text-indigo-300 text-xs font-mono border border-indigo-700/50">${numMatch[1]}</span> ${formatInline(numMatch[2])}</span>`;
      }
      return formatInline(line);
    });

    formattedBlocks.push(
      `<p class="text-slate-300 leading-loose text-sm sm:text-base mb-4">${formattedLines.join('<br />')}</p>`
    );
  }

  return formattedBlocks.join('\n');
}

// Helper to format inline elements (bold, italic, code, links)
function formatInline(str: string): string {
  if (!str) return '';

  return str
    // Bold: **text** or __text__
    .replace(/\*\*(.*?)\*\*/g, '<strong class="text-white font-extrabold">$1</strong>')
    .replace(/__(.*?)__/g, '<strong class="text-white font-extrabold">$1</strong>')
    // Italic: *text* or _text_
    .replace(/\*(.*?)\*/g, '<em class="text-indigo-200 italic">$1</em>')
    .replace(/_(.*?)_/g, '<em class="text-indigo-200 italic">$1</em>')
    // Inline code: `code`
    .replace(/`([^`]+)`/g, '<code class="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800 text-emerald-400 font-mono text-xs" dir="ltr">$1</code>')
    // Highlight: ==text==
    .replace(/==(.*?)==/g, '<mark class="bg-indigo-500/30 text-indigo-200 px-1.5 py-0.5 rounded border border-indigo-500/40">$1</mark>');
}
