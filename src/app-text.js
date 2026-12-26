import de from './data/translations/de.json' with { type: 'json' };
import es from './data/translations/es.json' with { type: 'json' };
import fr from './data/translations/fr.json' with { type: 'json' };
import it from './data/translations/it.json' with { type: 'json' };
import tr from './data/translations/tr.json' with { type: 'json' };

const translations = { de, es, fr, it, tr };

export function appText(app, language) {
  return translations[language]?.[app.id] ?? app;
}
