import { formatIDR } from './budgetEngine.js';

/**
 * Membuat kartu ringkasan siklus (Spendy Wrapped) dalam format PNG
 * lalu membagikannya via Web Share API atau mengunduhnya langsung.
 */
export async function shareOrDownloadWrappedCard({
  summary,
  streak,
  topCategory,
  cycleStartDate,
}) {
  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 960;
  const ctx = canvas.getContext('2d');

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, 720, 960);
  grad.addColorStop(0, '#0B1120');
  grad.addColorStop(1, '#064E3B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 720, 960);

  // Accent circle
  ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
  ctx.beginPath();
  ctx.arc(580, 140, 180, 0, Math.PI * 2);
  ctx.fill();

  // Header
  ctx.fillStyle = '#10B981';
  ctx.font = '700 28px system-ui, sans-serif';
  ctx.fillText('SPENDY WRAPPED', 56, 96);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 48px system-ui, sans-serif';
  ctx.fillText('Rapor Siklusmu', 56, 158);

  ctx.fillStyle = 'rgba(248, 250, 252, 0.65)';
  ctx.font = '500 22px system-ui, sans-serif';
  ctx.fillText(`Sejak ${cycleStartDate} • 100% Local-First`, 56, 198);

  const cards = [
    { label: 'TOTAL KELUAR SIKLUS INI', value: formatIDR(summary.totalSpent), color: '#F8FAFC' },
    { label: 'SISA DANA BEBAS', value: formatIDR(summary.totalRemaining), color: '#10B981' },
    { label: 'STREAK ANTI-BONCOS', value: `${streak} Hari Berturut-turut`, color: '#F59E0B' },
    {
      label: 'KATEGORI TERSERING',
      value: topCategory ? `${topCategory.category} (${topCategory.count}x)` : 'Belum ada data',
      color: '#38BDF8',
    },
  ];

  cards.forEach((card, i) => {
    const y = 250 + i * 150;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.beginPath();
    ctx.roundRect(56, y, 608, 124, 24);
    ctx.fill();

    ctx.fillStyle = 'rgba(248, 250, 252, 0.6)';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(card.label, 84, y + 44);

    ctx.fillStyle = card.color;
    ctx.font = '800 34px system-ui, sans-serif';
    ctx.fillText(card.value, 84, y + 92);
  });

  ctx.fillStyle = 'rgba(248, 250, 252, 0.5)';
  ctx.font = '500 20px system-ui, sans-serif';
  ctx.fillText('Smart daily spending limit • Anti-boncos', 56, 900);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return;

  const file = new File([blob], `spendy-wrapped-${cycleStartDate}.png`, {
    type: 'image/png',
  });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({
        title: 'Rapor Siklus Spendy',
        text: 'Cek progres hematku di Spendy!',
        files: [file],
      });
      return;
    } catch {
      // Fallback ke download jika share dibatalkan
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `spendy-wrapped-${cycleStartDate}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

