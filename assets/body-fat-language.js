(() => {
  const preferenceKey = 'healthmetrichub-body-fat-language';
  const dismissalKey = 'healthmetrichub-body-fat-language-dismissed';
  const choices = {
    en: { path: '/body-fat-calculator/' },
    fr: {
      path: '/fr/calculateur-masse-grasse/',
      name: 'Français',
      prompt: 'Ouvrir le calculateur en français',
      close: 'Fermer la suggestion de langue',
    },
    'pt-BR': {
      path: '/pt-br/calculadora-percentual-de-gordura-corporal/',
      name: 'Português (Brasil)',
      prompt: 'Abrir a calculadora em português',
      close: 'Fechar a sugestão de idioma',
    },
    'nl-BE': {
      path: '/nl-be/vetpercentage-berekenen/',
      name: 'Nederlands (België)',
      prompt: 'Open de calculator in het Nederlands',
      close: 'Taalsuggestie sluiten',
    },
    'de-BE': {
      path: '/de-be/koerperfettanteil-berechnen/',
      name: 'Deutsch (Belgien)',
      prompt: 'Körperfett-Rechner auf Deutsch öffnen',
      close: 'Sprachvorschlag schließen',
    },
  };
  const browserLocales = { fr: 'fr', pt: 'pt-BR', nl: 'nl-BE', de: 'de-BE' };

  function remember(locale) {
    try {
      localStorage.setItem(preferenceKey, locale);
    } catch {
      // The language links work even when storage is blocked.
    }
  }

  for (const link of document.querySelectorAll('[data-body-fat-language]')) {
    link.addEventListener('click', () => remember(link.dataset.bodyFatLanguage));
  }

  const suggestion = document.querySelector('[data-body-fat-language-suggestion]');
  if (!suggestion) return;

  let preference;
  let dismissed;
  try {
    preference = localStorage.getItem(preferenceKey);
    dismissed = sessionStorage.getItem(dismissalKey);
  } catch {
    // The browser and country can still supply suggestions.
  }

  function offerLanguages(locales) {
    const available = locales.filter(locale => locale !== 'en' && Object.hasOwn(choices, locale));
    if (!available.length) return;
    const key = available.join(',');
    if (key === dismissed) return;

    const options = document.createElement('span');
    options.className = 'language-suggestion-links';
    const single = available.length === 1;
    if (!single) options.append('Also available in');
    for (const locale of available) {
      const choice = choices[locale];
      const link = document.createElement('a');
      link.href = choice.path;
      link.lang = locale;
      link.hreflang = locale;
      link.textContent = single ? choice.prompt : choice.name;
      link.addEventListener('click', () => remember(locale));
      options.append(link);
    }

    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = '×';
    close.setAttribute('aria-label', single ? choices[available[0]].close : 'Dismiss language suggestion');
    close.addEventListener('click', () => {
      suggestion.hidden = true;
      try {
        sessionStorage.setItem(dismissalKey, key);
      } catch {
        // The suggestion remains dismissed on this page.
      }
    });

    suggestion.lang = single ? available[0] : 'en';
    suggestion.replaceChildren(options, close);
    suggestion.hidden = false;
  }

  if (Object.hasOwn(choices, preference)) {
    offerLanguages([preference]);
    return;
  }
  const browserLanguage = (navigator.languages?.[0] || navigator.language || '').split('-')[0].toLowerCase();
  if (Object.hasOwn(browserLocales, browserLanguage)) {
    offerLanguages([browserLocales[browserLanguage]]);
    return;
  }

  fetch('/api/body-fat-locales')
    .then(response => response.ok ? response.json() : null)
    .then(result => {
      if (Array.isArray(result?.locales)) offerLanguages(result.locales);
    })
    .catch(() => {}); // Manual switching is available on the calculator.
})();
