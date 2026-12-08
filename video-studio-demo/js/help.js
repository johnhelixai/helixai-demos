/* Help: how to make a video, and what each screen does. Plain content, no network calls. */
var Help = {
  render: function () {
    var p = document.getElementById('panel-help'); if (p._built) return; p._built = true; clear(p);
    function li(strong, text) { return h('li', null, h('strong', { text: strong + ' ' }), text); }
    function card(title, kids) { return h('section', { class: 'card' }, [h('h2', { text: title })].concat(kids)); }
    function para(t) { return h('p', { text: t }); }
    function dl(items) { var d = h('dl', { class: 'helpdl' }); items.forEach(function (x) { d.appendChild(h('dt', { text: x[0] })); d.appendChild(h('dd', { text: x[1] })); }); return d; }

    p.appendChild(h('div', { class: 'page-head' }, h('div', null, h('h1', { text: 'Help' }), h('p', { class: 'muted', text: 'How to make a video, and what each screen is for.' }))));

    p.appendChild(card('New here? Let the studio guide you', [
      para('The setup guide checks what is ready (the AI key, an app to film, your look) and takes you to the next thing to do. New video also walks you through four short steps.'),
      h('div', { class: 'row' }, btn('Open the setup guide', 'primary', function () { Guide.wizard(0); }), btn('Show the getting-started list again', '', function () { Guide.set('hide', null); location.hash = '#videos'; }))]));

    p.appendChild(card('Make your first video in five steps', [
      h('ol', { class: 'steps' },
        li('Set up your look once.', 'Open Brand & slides, choose where the logo goes, its background, the slide colours and the default slide layout. Every video then carries it, so you never repeat it.'),
        li('Choose what to film.', 'Open Apps and add the app or website you want to show (or give a web address on the next screen).'),
        li('Describe the video.', 'Open New video. Say what the video should show and who it is for, pick a length and a voice. Choose "Let the AI walk through it" or "I will walk through it myself".'),
        li('Check the cost, then confirm.', 'The estimate shows Claude, the voice-over and rendering separately. Nothing that spends money starts until you confirm.'),
        li('Review, render, share.', 'Read and edit the script, press Render, then watch and download the long video and the vertical Short.'))]));

    p.appendChild(card('Two ways to capture the screens', [
      dl([
        ['Let the AI walk through it', 'A camera-operator model drives the app in a hidden browser and captures the screens you described. Fastest, but it uses Claude and varies with the number of steps the site takes. If the app needs a login, save one for it on the Apps tab and the studio signs in first; the New video form tells you whether that is needed.'],
        ['I will walk through it myself', 'A real browser opens on screen. Click, type and scroll as you normally would and each click is captured. Capturing is free; Claude is used once when you press Finish, to write the script. Use this when a login cannot be automated (a Google account with 2-step verification, for example), or you want full control of what appears.']])]));

    p.appendChild(card('What each screen does', [
      dl([
        ['Videos', 'Your library. Search, filter by status and sort; open a video to review, edit, render, watch or download it. Renders wait in line when another is running, and the browser can notify you when one finishes.'],
        ['New video', 'Starts a video. Choose the app or website, describe what to show, set the length, voice and brand look, see the estimated cost, then start.'],
        ['Apps', 'The apps and websites you can film. Pick one to check its connection, edit it, save a login (user name and password, kept encrypted) or press Sign in by hand to sign in yourself once. If an automatic sign-in fails, you see where it stopped.'],
        ['Brand & slides', 'The logo (HelixAI or your own upload), its position, size and background (white plate, transparent, or transparent white), the accent, deep and background colours, light or dark slides, and the default slide layout. A live preview shows the result.'],
        ['Prompts', 'The instructions given to the camera operator and the script writer, with the model and effort for each. Edit and keep version history; most people never need to.'],
        ['Settings', 'Four sections: keys and voices (and the default voice); models; costs and rates (update prices from the providers, see what you have spent and set a monthly budget); and the pronunciation list plus export and restore.'],
        ['Admin', 'Admins only. Add and remove people and set their role, paste the AI keys, see what the studio is connected to, and read the activity record of sign-ins and changes.'],
        ['Help', 'This page.']])]));

    p.appendChild(card('Inside a video', [
      dl([
        ['Settings and Re-record', 'The prompt, length, voice and capture method. Re-record captures the screens again, which is a paid step for the AI method.'],
        ['Captures', 'The screens that were recorded. Check that the right pages appear.'],
        ['Script', 'The video is a list of cards, each with narration and one or more screens. Edit the words, reorder cards, and choose which screens appear in the vertical Short. Each card has a Slide layout (columns, tiles, steps, statement) and a Preview slide button. Press Save script when done. Rewrite this card redoes one card from a hint (a few cents). Preview all slides shows every card as drawn. Earlier versions of the script are kept and can be restored.'],
        ['Rewrite', 'At the top of the Script tab: rewrite the whole script from the screens you already have, with a short instruction. Inside each card: rewrite just that card. You see the price first, and the earlier wording is kept under Versions.'],
        ['What now?', 'The blue line under the progress steps always says what to do next for that video, with a button for it.'],
        ['Screens', 'Remove a screen from the whole video, or replace its picture with your own screenshot.'],
        ['Captions', 'After a render, download the captions as an SRT file for the long video and the Short.'],
        ['Voice', 'For OpenAI voices, pick a voice by name and press "Hear a sample" before you render.'],
        ['Brand look', 'The logo and colours this video was made with. "Use the current brand kit" updates it to your latest Brand & slides settings.'],
        ['What to render', 'Long video, Short (9:16), or both. The render cost is shown first; Piper voices run on this machine and cost nothing.'],
        ['Render status', 'Live progress, then the finished videos to watch and download. To change a video, edit the script, save, and use Render again; lines you did not change reuse their saved narration.']])]));

    p.appendChild(card('Who can do what', [
      dl([
        ['Everyone who signs in', 'Make videos, edit and rewrite scripts, render, watch and download, set the brand look and the default voice.'],
        ['Admins', 'Everything above, plus: add, change and delete apps and their saved logins, export and restore, and the Admin tab (people, AI keys, connections, activity).'],
        ['Forgot your password?', 'Ask an admin to reset it on the Admin tab. You can change your own password from the menu at the top.']])]));

    p.appendChild(card('If something goes wrong', [
      dl([
        ['The screens do not show what I need', 'Press Re-record (top right of the video) and choose "I will walk through it myself": you click to the exact screens and capture them. Or rewrite the brief to name the screens, in order.'],
        ['The recording stopped at a login page', 'The app needs a sign-in. On the Apps tab pick the app and either press Edit and save a login, or press Sign in by hand once.'],
        ['The voice says a word wrong', 'Add the word under Settings > Pronunciation and backup. The captions keep the normal spelling.'],
        ['The video is too long or too short', 'The line under the Script title shows the spoken length against your target. Edit or rewrite the narration, or change the length when you re-record.'],
        ['A step failed', 'Open the Activity tab on the video: it says what happened. Your script is kept, so you can usually just press Render again.'],
        ['Nothing happens when I press a button', 'Look for a red message near the button, and for the blue "What now?" line on a video. If you were signed out, you are sent to the sign-in page.']])]));

    p.appendChild(card('Words used in the studio', [
      dl([
        ['Capture', 'A picture of one screen of the app, taken while recording.'],
        ['Card', 'One slide of the script: a heading, a line of narration, and the screens shown with it.'],
        ['Camera operator', 'The AI that drives the app and takes the captures (only with "Let the AI walk through it").'],
        ['Script writer', 'The AI that turns the captures into cards and narration.'],
        ['Render', 'Turning the script, screens and voice into the finished video.'],
        ['Short', 'The vertical 9:16 version of the video, for phones and social media.'],
        ['Read-only app', 'An app the AI may look at but not change: it will not press buttons that delete, send or pay.']])]));

    p.appendChild(card('Tips', [
      h('ul', null,
        h('li', { text: 'Test with the free Piper voice first, then switch to OpenAI for the final render.' }),
        h('li', { text: 'A transparent logo with a white mark reads best on dark screen recordings; use the white plate on busy or mixed screens.' }),
        h('li', { text: 'Use explainer slides only to define a term before the screens; show real screens for everything else.' }),
        h('li', { text: 'Estimates are approximate and use the rates in Settings. Check those rates are current if a provider changes its prices.' }))]));
  }
};
