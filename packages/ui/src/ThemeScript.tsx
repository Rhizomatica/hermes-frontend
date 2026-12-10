/**
 * ThemeScript — synchronous flash-prevention for the system theme.
 *
 * The root layout already sets the `dark` class from the shared
 * `hermes-theme` cookie on the server. This script covers the one case the
 * server cannot know: a visitor with no stored preference, who should follow
 * the operating system before the first paint instead of after hydration.
 *
 * It runs before the page content is parsed, so the correct palette is
 * painted immediately. When a stored preference exists it only re-asserts the
 * class the server already rendered, which keeps hydration stable.
 */
const SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|;\\s*)hermes-theme=(dark|light)/);var s=m&&m[1];if(s!=='dark'&&s!=='light'){try{s=localStorage.getItem('hermes-theme')}catch(e){}}if(s!=='dark'&&s!=='light'){s=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.classList.toggle('dark',s==='dark')}catch(e){}})();`;

export default function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
