// @ts-check
import { ContentError } from './content.mjs';

/**
 * The tester form. It posts straight to a private form inbox, because this public repo must never hold anyone's address.
 * Left out until site.json has a "signupUrl".
 * @param {unknown} url
 * @param {(text: string) => string} escape
 * @returns {string}
 */
export function renderSignup(url, escape) {
  if (url === undefined || url === '') return '';
  if (typeof url !== 'string' || !url.startsWith('https://')) throw new ContentError('site.json: "signupUrl" must start with https://.');
  return `<section class="signup" id="test" aria-labelledby="signup-title">
<h2 id="signup-title">Want to test the game?</h2>
<p>Sign up and we'll email you when there's a version to try.</p>
<form action="${escape(url)}" method="post">
<label>Name <input name="name" autocomplete="name" maxlength="80" required></label>
<label>Email <input name="email" type="email" autocomplete="email" maxlength="200" required></label>
<label>Computer <select name="computer" required><option value="">Choose one</option><option>Windows</option><option>Mac</option><option>Both</option></select></label>
<input class="trap" name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true">
<button>Sign me up</button>
</form>
<p class="small">Your details go to a private list and are only used for testing this game. Ask us any time to be taken off it.</p>
</section>
`;
}
