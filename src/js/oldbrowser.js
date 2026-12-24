/*
 * Copyright (C) 2026 Domestone S.r.l.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as
 * published by the Free Software Foundation, either version 3 of the
 * License, or (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */
/* A browser that is too old for Valesta: a notice that says what to do.
   The styles of the app and of the report need :has(), container queries and color-mix(): Chrome, Edge and Android System WebView
   111, Firefox 121, Safari 16.2. With an older one the app is out of order, and the shade of a cover is lost under its white title.
   This program comes first in the page and must run where the others cannot even be read: only words of JavaScript of 2009, its own
   texts, its own colours. It says and does nothing in a browser of today. */
(function () {
  'use strict';
  var TEXTS = {
    en: {
      webTitle: 'This browser is too old for Valesta',
      web: 'Parts of the app and of the report can be missing or out of place. Update the browser, or open Valesta in a recent version of Chrome, Edge, Firefox or Safari.',
      appTitle: 'A part of Android must be updated',
      app: 'Valesta uses Android System WebView, and the version on this device is too old: parts of the app and of the report can be missing or out of place. Update it in the Play Store, together with Chrome.',
      go: 'Go on anyway'
    },
    es: {
      webTitle: 'Este navegador es demasiado antiguo para Valesta',
      web: 'Partes de la app y del informe pueden faltar o estar fuera de su sitio. Actualiza el navegador, o abre Valesta en una versión reciente de Chrome, Edge, Firefox o Safari.',
      appTitle: 'Hay que actualizar una parte de Android',
      app: 'Valesta usa Android System WebView, y la versión de este dispositivo es demasiado antigua: partes de la app y del informe pueden faltar o estar fuera de su sitio. Actualízala en Play Store, junto con Chrome.',
      go: 'Continuar de todos modos'
    },
    it: {
      webTitle: 'Questo browser è troppo vecchio per Valesta',
      web: 'Parti dell’app e del report possono mancare o essere fuori posto. Aggiorna il browser, oppure apri Valesta in una versione recente di Chrome, Edge, Firefox o Safari.',
      appTitle: 'Una parte di Android va aggiornata',
      app: 'Valesta usa Android System WebView, e la versione su questo dispositivo è troppo vecchia: parti dell’app e del report possono mancare o essere fuori posto. Aggiornala dal Play Store, insieme a Chrome.',
      go: 'Continua lo stesso'
    },
    fr: {
      webTitle: 'Ce navigateur est trop ancien pour Valesta',
      web: 'Des parties de l’app et du rapport peuvent manquer ou être mal placées. Mettez le navigateur à jour, ou ouvrez Valesta dans une version récente de Chrome, Edge, Firefox ou Safari.',
      appTitle: 'Une partie d’Android doit être mise à jour',
      app: 'Valesta utilise Android System WebView, et la version de cet appareil est trop ancienne\u00a0: des parties de l’app et du rapport peuvent manquer ou être mal placées. Mettez-la à jour dans le Play Store, avec Chrome.',
      go: 'Continuer quand même'
    },
    de: {
      webTitle: 'Dieser Browser ist zu alt für Valesta',
      web: 'Teile der App und des Berichts können fehlen oder an der falschen Stelle stehen. Aktualisieren Sie den Browser, oder öffnen Sie Valesta in einer neueren Version von Chrome, Edge, Firefox oder Safari.',
      appTitle: 'Ein Teil von Android muss aktualisiert werden',
      app: 'Valesta verwendet Android System WebView, und die Version auf diesem Gerät ist zu alt: Teile der App und des Berichts können fehlen oder an der falschen Stelle stehen. Aktualisieren Sie sie im Play Store, zusammen mit Chrome.',
      go: 'Trotzdem fortfahren'
    },
    pt: {
      webTitle: 'Este navegador é demasiado antigo para a Valesta',
      web: 'Partes da app e do relatório podem faltar ou estar fora do lugar. Atualize o navegador, ou abra a Valesta numa versão recente do Chrome, Edge, Firefox ou Safari.',
      appTitle: 'É preciso atualizar uma parte do Android',
      app: 'A Valesta usa o Android System WebView, e a versão deste dispositivo é demasiado antiga: partes da app e do relatório podem faltar ou estar fora do lugar. Atualize-a na Play Store, juntamente com o Chrome.',
      go: 'Continuar mesmo assim'
    },
    nl: {
      webTitle: 'Deze browser is te oud voor Valesta',
      web: 'Delen van de app en van het rapport kunnen ontbreken of verkeerd staan. Werk de browser bij, of open Valesta in een recente versie van Chrome, Edge, Firefox of Safari.',
      appTitle: 'Een onderdeel van Android moet worden bijgewerkt',
      app: 'Valesta gebruikt Android System WebView, en de versie op dit apparaat is te oud: delen van de app en van het rapport kunnen ontbreken of verkeerd staan. Werk die bij in de Play Store, samen met Chrome.',
      go: 'Toch doorgaan'
    },
    pl: {
      webTitle: 'Ta przeglądarka jest za stara dla aplikacji Valesta',
      web: 'Części aplikacji i raportu może brakować albo mogą być nie na swoim miejscu. Zaktualizuj przeglądarkę albo otwórz Valestę w nowszej wersji przeglądarki Chrome, Edge, Firefox lub Safari.',
      appTitle: 'Trzeba zaktualizować część Androida',
      app: 'Valesta używa składnika Android System WebView, a jego wersja na tym urządzeniu jest za stara: części aplikacji i raportu może brakować albo mogą być nie na swoim miejscu. Zaktualizuj go w Sklepie Play, razem z Chrome.',
      go: 'Kontynuuj mimo to'
    },
    cs: {
      webTitle: 'Tento prohlížeč je pro aplikaci Valesta příliš starý',
      web: 'Části aplikace a zprávy mohou chybět nebo být na nesprávném místě. Aktualizujte prohlížeč, nebo otevřete aplikaci Valesta v novější verzi prohlížeče Chrome, Edge, Firefox nebo Safari.',
      appTitle: 'Je třeba aktualizovat část systému Android',
      app: 'Valesta používá součást Android System WebView a její verze v tomto zařízení je příliš stará: části aplikace a zprávy mohou chybět nebo být na nesprávném místě. Aktualizujte ji v Obchodě Play společně s prohlížečem Chrome.',
      go: 'Přesto pokračovat'
    },
    hu: {
      webTitle: 'Ez a böngésző túl régi a Valestához',
      web: 'Az alkalmazás és a jelentés egyes részei hiányozhatnak, vagy rossz helyre kerülhetnek. Frissítse a böngészőt, vagy nyissa meg a Valestát a Chrome, az Edge, a Firefox vagy a Safari egyik újabb verziójában.',
      appTitle: 'Az Android egyik részét frissíteni kell',
      app: 'A Valesta az Android System WebView összetevőt használja, és ezen az eszközön túl régi verzió van belőle: az alkalmazás és a jelentés egyes részei hiányozhatnak, vagy rossz helyre kerülhetnek. Frissítse a Play Áruházban, a Chrome-mal együtt.',
      go: 'Folytatás ennek ellenére'
    },
    ro: {
      webTitle: 'Acest browser este prea vechi pentru Valesta',
      web: 'Părți din aplicație și din raport pot lipsi sau pot fi așezate greșit. Actualizați browserul sau deschideți Valesta într-o versiune recentă de Chrome, Edge, Firefox ori Safari.',
      appTitle: 'O parte din Android trebuie actualizată',
      app: 'Valesta folosește Android System WebView, iar versiunea de pe acest dispozitiv este prea veche: părți din aplicație și din raport pot lipsi sau pot fi așezate greșit. Actualizați-o din Magazin Play, împreună cu Chrome.',
      go: 'Continuă oricum'
    },
    hr: {
      webTitle: 'Ovaj je preglednik prestar za Valestu',
      web: 'Dijelovi aplikacije i izvješća mogu nedostajati ili biti na krivom mjestu. Ažurirajte preglednik ili otvorite Valestu u novijoj verziji preglednika Chrome, Edge, Firefox ili Safari.',
      appTitle: 'Treba ažurirati dio sustava Android',
      app: 'Valesta koristi Android System WebView, a verzija na ovom uređaju je prestara: dijelovi aplikacije i izvješća mogu nedostajati ili biti na krivom mjestu. Ažurirajte je u Trgovini Play, zajedno s Chromeom.',
      go: 'Ipak nastavi'
    },
    da: {
      webTitle: 'Denne browser er for gammel til Valesta',
      web: 'Dele af appen og af rapporten kan mangle eller stå forkert. Opdater browseren, eller åbn Valesta i en nyere version af Chrome, Edge, Firefox eller Safari.',
      appTitle: 'En del af Android skal opdateres',
      app: 'Valesta bruger Android System WebView, og versionen på denne enhed er for gammel: dele af appen og af rapporten kan mangle eller stå forkert. Opdater den i Play Butik sammen med Chrome.',
      go: 'Fortsæt alligevel'
    },
    sv: {
      webTitle: 'Den här webbläsaren är för gammal för Valesta',
      web: 'Delar av appen och av rapporten kan saknas eller hamna fel. Uppdatera webbläsaren, eller öppna Valesta i en nyare version av Chrome, Edge, Firefox eller Safari.',
      appTitle: 'En del av Android behöver uppdateras',
      app: 'Valesta använder Android System WebView, och versionen på den här enheten är för gammal: delar av appen och av rapporten kan saknas eller hamna fel. Uppdatera den i Play Butik tillsammans med Chrome.',
      go: 'Fortsätt ändå'
    },
    nb: {
      webTitle: 'Denne nettleseren er for gammel for Valesta',
      web: 'Deler av appen og av rapporten kan mangle eller havne feil. Oppdater nettleseren, eller åpne Valesta i en nyere versjon av Chrome, Edge, Firefox eller Safari.',
      appTitle: 'En del av Android må oppdateres',
      app: 'Valesta bruker Android System WebView, og versjonen på denne enheten er for gammel: deler av appen og av rapporten kan mangle eller havne feil. Oppdater den i Play Butikk sammen med Chrome.',
      go: 'Fortsett likevel'
    },
    zh: {
      webTitle: '此浏览器版本过旧，无法正常使用 Valesta',
      web: '应用和报告的部分内容可能缺失或错位。请更新浏览器，或用较新版本的 Chrome、Edge、Firefox 或 Safari 打开 Valesta。',
      appTitle: 'Android 的一个组件需要更新',
      app: 'Valesta 使用 Android System WebView，而本设备上的版本过旧：应用和报告的部分内容可能缺失或错位。请在 Play 商店中将它与 Chrome 一起更新。',
      go: '仍然继续'
    },
    ru: {
      webTitle: 'Этот браузер слишком старый для Valesta',
      web: 'Части приложения и отчёта могут отсутствовать или оказаться не на своём месте. Обновите браузер или откройте Valesta в более новой версии Chrome, Edge, Firefox или Safari.',
      appTitle: 'Нужно обновить компонент Android',
      app: 'Valesta использует Android System WebView, а его версия на этом устройстве слишком старая: части приложения и отчёта могут отсутствовать или оказаться не на своём месте. Обновите его в Play Маркете вместе с Chrome.',
      go: 'Всё равно продолжить'
    }
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = { TEXTS: TEXTS }; return; }

  function can(what) { try { return !!(window.CSS && CSS.supports && CSS.supports(what)); } catch (e) { return false; } }
  if (can('selector(:has(a))') && can('(container-type: inline-size)') && can('(color: color-mix(in srgb, red, blue))')) return;

  // The language chosen in the app, else the first one of the browser that Valesta speaks (as AppCore.uiLangFor).
  function words() {
    var tags = []; var i; var l;
    try { tags.push(localStorage.getItem('valesta-ui-lang')); } catch (e) { /* no storage: the browser says the language */ }
    tags = tags.concat(navigator.languages || [navigator.language]);
    for (i = 0; i < tags.length; i += 1) {
      l = String(tags[i] || '').toLowerCase().split(/[-_]/)[0];
      if (l === 'no' || l === 'nn') l = 'nb';
      if (Object.prototype.hasOwnProperty.call(TEXTS, l)) return TEXTS[l];
    }
    return TEXTS.en;
  }
  function part(tag, text, style) { var x = document.createElement(tag); x.textContent = text; x.style.cssText = style; return x; }
  var t = words();
  var inApp = /; wv\)/.test(navigator.userAgent); // the browser part of an Android app
  var box = document.createElement('div');
  box.id = 'old-browser';
  box.setAttribute('role', 'alert');
  box.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:2147483647;box-sizing:border-box;padding:14px 16px;padding-top:calc(14px + env(safe-area-inset-top, 0px));'
    + 'background:#FFFDFA;color:#27221D;border-bottom:3px solid #8E5434;box-shadow:0 6px 24px rgba(39,34,29,.25);font:15px/22px system-ui,-apple-system,Roboto,sans-serif;text-align:left';
  box.appendChild(part('strong', inApp ? t.appTitle : t.webTitle, 'display:block;font-size:16px'));
  box.appendChild(part('p', inApp ? t.app : t.web, 'margin:4px 0 0'));
  var button = 'display:inline-block;margin:12px 10px 0 0;padding:9px 14px;border:1px solid #8E5434;border-radius:8px;font:inherit;font-weight:600;text-decoration:none;';
  if (inApp) { // up to Android 9 the part is in Chrome, then it is an app of its own
    var version = /Android (\d+)/.exec(navigator.userAgent);
    var play = part('a', 'Google Play', button + 'background:#8E5434;color:#FFFDFA');
    play.href = 'https://play.google.com/store/apps/details?id=' + (version && Number(version[1]) < 10 ? 'com.android.chrome' : 'com.google.android.webview');
    box.appendChild(play);
  }
  document.body.appendChild(box);
  // To go on makes sense only where the app has started.
  var looks = 0;
  var timer = setInterval(function () {
    looks += 1;
    if (!window.__valesta) { if (looks > 100) clearInterval(timer); return; }
    clearInterval(timer);
    var go = part('button', t.go, button + 'background:none;color:#7A4528');
    go.type = 'button';
    go.addEventListener('click', function () { box.parentNode.removeChild(box); });
    box.appendChild(go);
  }, 200);
}());
