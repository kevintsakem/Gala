document.addEventListener('DOMContentLoaded', () => {
  // Configuration API
  const API_URL = '/api';

  const form = document.getElementById('regForm');
  const confBox = document.getElementById('confirmation');
  const confText = document.getElementById('confText');
  const ticketDetails = document.getElementById('ticketDetails');
  const qrCanvas = document.getElementById('qrcodeCanvas');
  const downloadBtn = document.getElementById('downloadTicketBtn');
  const submitBtn = form.querySelector('button[type="submit"]');

  const spinner = document.querySelector('.loading-spinner');
  const ticketEl = document.getElementById('ticket');

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    // Cacher le formulaire
    form.style.display = 'none';

    // Afficher la section de confirmation avec le spinner
    confBox.style.display = 'block';
    spinner.style.display = 'block';
    confText.innerText = 'Enregistrement de votre réservation...';

    // Désactiver le bouton
    submitBtn.disabled = true;
    submitBtn.textContent = 'Traitement en cours...';

    const data = new FormData(form);
    const formDataObj = Object.fromEntries(data);

    try {
      const res = await fetch(`${API_URL}/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formDataObj),
      });

      const json = await res.json();

      // Cacher le spinner
      spinner.style.display = 'none';

      if (!json.success) {
        throw new Error(json.error || 'Une erreur inconnue est survenue.');
      }

      // Affiche le message de confirmation
      confText.innerHTML = `Bienvenue <strong>${escapeHtml(json.data.full_name)}</strong> !<br>
        Votre ID de réservation est : <strong>${json.data.id}</strong>.<br>
        Votre place est maintenant réservée.`;

      // Remplit les détails du ticket
      ticketDetails.innerHTML = `
        <strong>Nom:</strong> ${escapeHtml(json.data.full_name)}<br>
        <strong>Téléphone:</strong> ${escapeHtml(json.data.phone)}<br>
        <strong>Église:</strong> ${escapeHtml(json.data.church)}<br>
        <strong>ID:</strong> ${json.data.id}<br>
        <strong>Date:</strong> 19 Décembre — 16:00<br>
        <strong>Lieu:</strong> MEEC CENTRE<br>
        <strong>Tarif:</strong> 5000 FCFA
      `;

      // Génère le code QR
      const qrPayload = JSON.stringify({
        id: json.data.id,
        name: json.data.full_name,
        event: 'ELEGANCE-NOBLESSE-VIE EN CHRIST'
      });

      new QRious({
        element: qrCanvas,
        value: qrPayload,
        size: 160,
        foreground: 'black',
        background: 'white',
        level: 'H'
      });

      // Afficher le ticket
      setTimeout(() => {
        ticketEl.style.display = 'block';
        downloadBtn.style.display = 'block';
      }, 100);

      // Configure le bouton de téléchargement
      downloadBtn.onclick = () => {
        html2canvas(ticketEl, { backgroundColor: '#ffffff' }).then(canvas => {
          const link = document.createElement('a');
          link.download = `Ticket_Gala_${json.data.id}_${json.data.full_name.replace(/ /g, '_')}.png`;
          link.href = canvas.toDataURL('image/png');
          link.click();
        });
      };

    } catch (err) {
      console.error(err);
      spinner.style.display = 'none';
      confText.innerHTML = `<span style="color:tomato;">Erreur : ${err.message}.</span><br><br>Veuillez vérifier votre connexion ou réessayer.`;

      const retryButton = document.createElement('button');
      retryButton.textContent = 'Réessayer';
      retryButton.className = 'btn';
      retryButton.style.marginTop = '1rem';
      retryButton.onclick = () => window.location.reload();
      confText.appendChild(retryButton);
    }
  });

  // Fonction pour échapper les caractères HTML
  function escapeHtml(str) {
    if (!str) return '';
    return String(str).replace(/[&<>"'`=\/]/g, s => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
      '/': '&#x2F;', '`': '&#x60;', '=': '&#x3D;'
    }[s]));
  }
});
