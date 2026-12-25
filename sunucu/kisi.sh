#!/usr/bin/env bash
# Fi'yi başkasıyla paylaşma: her kişiye ayrı gizli adres, ayrı servis, ayrı takip listesi ve bildirim. Ana kullanıcının verisine dokunmaz.
#   phi kisi                  kişiler ve durumları
#   phi kisi ekle <ad>        yeni kişi, adresini yazar      phi kisi adres <ad>   adresi yeniden yazar
#   phi kisi yenile <ad>      yeni adres; eskisi kapanır     phi kisi kapat <ad>   adresi ve servisi kapatır, verisi sunucuda durur
set -euo pipefail
A=/etc/fi; C=/etc/caddy/ek; V=/var/lib/fi-kisi
[ "$(id -u)" = 0 ] || { echo "root ile çalıştır."; exit 1; }
oku() { sed -n "s/^$2=//p" "$1"; }
IS="${1:-liste}"; AD="${2:-}"; E="$A/kisi/$AD.env"
if [ "$IS" != liste ]; then
  [[ "$AD" =~ ^[a-z0-9]{2,20}$ ]] || { echo "Ad gerekli: küçük harf ve rakam, 2-20 karakter (Türkçe harf yok)."; exit 1; }
  [ "$IS" = ekle ] || [ -f "$E" ] || { echo "Böyle bir kişi yok: $AD"; exit 1; }
fi
adres() { echo "https://$(oku "$A/ayar.env" FI_ALAN)/$(oku "$E" FI_GIZLI)/"; }
yaz() { # gizli port
  (umask 077; printf '%s\n' "FI_GIZLI=$1" "FI_PORT=$2" "FI_DEPO=$V/$AD" "FI_ILETISIM=$(oku "$A/ayar.env" FI_ILETISIM)" > "$E")
  # Ana adresin kuralından türetilir: aynı dosya koruması, yalnız yol ve port değişir.
  local g p; g="$(oku "$A/ayar.env" FI_GIZLI)"; p="$(oku "$A/ayar.env" FI_PORT)"; local y="$C/fi-kisi-$AD.caddy"
  sed -e "s|/$g|/$1|g" -e "s|127.0.0.1:$p|127.0.0.1:$2|" "$C/fi.caddy" > "$y"; chown root:caddy "$y"; chmod 640 "$y"
  if grep -q "$g" "$y" || ! grep -q "127.0.0.1:$2" "$y" || ! caddy validate --adapter caddyfile --config /etc/caddy/Caddyfile >/dev/null 2>&1; then rm -f "$y"; echo "Web kuralı kurulamadı, adres açılmadı."; exit 1; fi
  systemctl enable -q "fi@$AD"; systemctl restart "fi@$AD"; systemctl reload caddy
}
case "$IS" in
  liste) n=0; for f in "$A"/kisi/*.env; do [ -f "$f" ] || continue; n=1; a="$(basename "$f" .env)"; echo "$a: $(systemctl is-active "fi@$a" || true) $(curl -fsS -m 5 "http://127.0.0.1:$(oku "$f" FI_PORT)/api/durum" | grep -oE '"cihaz":[0-9]+' || true)"; done; [ $n = 1 ] || echo "Başka kişi yok." ;;
  ekle)
    [ ! -f "$E" ] || { echo "$AD zaten var. Adresi: phi kisi adres $AD"; exit 1; }
    P=8801; while grep -qs "^FI_PORT=$P$" "$A"/kisi/*.env || ss -ltnH "sport = :$P" | grep -q .; do P=$((P + 1)); done
    yaz "k-$(openssl rand -hex 16)" "$P"; adres ;;
  adres) adres ;;
  yenile) yaz "k-$(openssl rand -hex 16)" "$(oku "$E" FI_PORT)"; adres ;;
  kapat) rm -f "$C/fi-kisi-$AD.caddy"; systemctl reload caddy; systemctl disable -q --now "fi@$AD"; rm -f "$E"; echo "$AD kapatıldı. Verisi duruyor: $V/$AD" ;;
  *) echo "Kullanım: phi kisi [ekle|adres|yenile|kapat <ad>]"; exit 1 ;;
esac
