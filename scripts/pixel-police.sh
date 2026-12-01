#!/usr/bin/env bash
# Pixel Police (React) — runs after Edit/Write on .tsx/.jsx files.
# Deterministic checks only (mechanics). Judgment lives in docs/design/RULES.md.
# Every message cites a rule/* ID so it's traceable back to the registry.
#
# This is the React/TSX port for ai-gateway-fe. The UI comes from the Pixel React
# library in src/components/pixel/ (Button, Modal, Drawer, Select, Autocomplete,
# Icon, …) with camelCase JSX props (variant, size, isRounded, isFullWidth,
# leftIcon, rightIcon, isDisabled, isLoading). Tokens are --pxl-* decision tokens
# (see pixel-library.css) over --mp-* primitives.

set -uo pipefail

INPUT=$(cat)
FILE=$(echo "$INPUT" | jq -r '.tool_input.file_path // empty')

# Only check React source files
[[ "$FILE" != *.tsx && "$FILE" != *.jsx ]] && exit 0
[[ ! -f "$FILE" ]] && exit 0

# Skip the Pixel library's own source (it legitimately hand-rolls primitives &
# defines the --pxl-*/--mp-* tokens) and generated/test files.
case "$FILE" in
  */src/pixel/*) exit 0 ;;
  *.test.tsx|*.test.jsx|*/__tests__/*) exit 0 ;;
esac

VIOLATIONS=()

# rule/token-no-hardcoded-color — hex/rgb/rgba/hsl in styles must be a token.
# Skip lines that already reference a var() token.
if grep -nE '(#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\()' "$FILE" 2>/dev/null \
     | grep -vE 'var\(--' | grep -qiE 'color|background|border|fill|stroke|boxShadow|style'; then
  LINES=$(grep -nE '(#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\()' "$FILE" | grep -vE 'var\(--' \
           | grep -iE 'color|background|border|fill|stroke|boxShadow|style' | head -3 | sed 's/^/    /')
  VIOLATIONS+=("rule/token-no-hardcoded-color — use a semantic token (var(--pxl-*) decision token, or --mp-* / --accent) not a literal color:\n$LINES")
fi

# rule/token-no-raw-html — hand-rolled interactive primitives; use the Pixel React
# component instead (Button / Input / Select / Textarea). Flags lowercase JSX tags.
if grep -qE '<(button|input|select|textarea)[ />]' "$FILE" 2>/dev/null; then
  LINES=$(grep -nE '<(button|input|select|textarea)[ />]' "$FILE" | head -3 | sed 's/^/    /')
  VIOLATIONS+=("rule/token-no-raw-html — don't hand-roll <button>/<input>/<select>/<textarea>; use Button / Input / Select / Autocomplete / Textarea from @/pixel:\n$LINES")
fi

# rule/token-no-hardcoded-spacing — literal px in a JSX style object (margin/padding/gap/etc.)
if grep -qE '(margin|padding|gap|width|height|top|left|right|bottom)[A-Za-z]*:[[:space:]]*['"'"'"][0-9]+px' "$FILE" 2>/dev/null; then
  LINES=$(grep -nE '(margin|padding|gap|width|height|top|left|right|bottom)[A-Za-z]*:[[:space:]]*['"'"'"][0-9]+px' "$FILE" | head -3 | sed 's/^/    /')
  VIOLATIONS+=("rule/token-no-hardcoded-spacing — use a spacing token (var(--mp-spacing-*)/--pxl-*) not a literal px in inline styles:\n$LINES")
fi

# rule/token-pixel3-only — no non-pixel3 @mekari imports
if grep -qE "from ['\"]@mekari/pixel[^3'\"]" "$FILE" 2>/dev/null; then
  LINES=$(grep -nE "from ['\"]@mekari/pixel[^3'\"]" "$FILE" | head -3 | sed 's/^/    /')
  VIOLATIONS+=("rule/token-pixel3-only — import from @mekari/pixel3* only:\n$LINES")
fi

# rule/surface-border-no-shadow — no drop-shadow on a surface (inset / allow-shadow exempt)
if grep -nE 'boxShadow|box-shadow|--mp-shadows-' "$FILE" 2>/dev/null | grep -viqE 'inset|pixel-police-allow-shadow'; then
  LINES=$(grep -nE 'boxShadow|box-shadow|--mp-shadows-' "$FILE" | grep -viE 'inset|pixel-police-allow-shadow' | head -3 | sed 's/^/    /')
  VIOLATIONS+=("rule/surface-border-no-shadow — Enterprise surfaces use a 1px border, not box-shadow (add // pixel-police-allow-shadow if a raised overlay genuinely needs it):\n$LINES")
fi

# rule/type-no-italic — no italic (fontStyle italic / <i> / <em>)
if grep -qE "fontStyle:[[:space:]]*['\"]italic|font-style:[[:space:]]*italic|<i>|<i [^>]*>|<em>|<em [^>]*>" "$FILE" 2>/dev/null; then
  LINES=$(grep -nE "fontStyle:[[:space:]]*['\"]italic|font-style:[[:space:]]*italic|<i>|<i [^>]*>|<em>|<em [^>]*>" "$FILE" | head -3 | sed 's/^/    /')
  VIOLATIONS+=("rule/type-no-italic — no italic; de-emphasize with smaller size + secondary color, emphasize with weight:\n$LINES")
fi

# rule/select-no-raw-native — a raw native <select> specifically (covered above but named)
# (handled by rule/token-no-raw-html)

# rule/btn-cancel-ghost — a Cancel/dismiss button not using the ghost variant. Heuristic.
# Match the button LABEL after the tag close (>Cancel), not a handler like onClose,
# and only flag when a non-ghost variant sits on the same line.
if grep -nE '>[[:space:]]*(Cancel|Batal|Dismiss|Back|Close|Keep editing)\b' "$FILE" 2>/dev/null | grep -iqE 'variant=["'"'"'](secondary|primary|danger|tertiary)'; then
  LINES=$(grep -nE '>[[:space:]]*(Cancel|Batal|Dismiss|Back|Close|Keep editing)\b' "$FILE" | grep -iE 'variant=["'"'"'](secondary|primary|danger|tertiary)' | head -3 | sed 's/^/    /')
  VIOLATIONS+=("rule/btn-cancel-ghost — Cancel/dismiss must be variant=\"ghost\":\n$LINES")
fi

# Button strict rules — inspect each <Button …> opening tag (multi-line aware).
# rule/btn-no-size-md, rule/btn-sm-secondary-only, rule/btn-danger-no-icon,
# rule/btn-sm-dropdown-only, rule/btn-no-full-width, rule/btn-no-disabled-validation.
BTN=$(perl -0777 -ne '
  while (/<Button\b([^>]*?)\/?>/sg) {
    my $a = $1;
    (my $snip = $a) =~ s/\s+/ /g; $snip =~ s/^ //; $snip = substr($snip,0,72);
    my $sec   = $a =~ /variant\s*=\s*["'"'"']secondary["'"'"']/;
    my $dang  = $a =~ /variant\s*=\s*["'"'"']danger["'"'"']/;
    my $sm    = $a =~ /size\s*=\s*["'"'"']sm["'"'"']/;
    my $md    = $a =~ /size\s*=\s*["'"'"']md["'"'"']/;
    my $left  = $a =~ /leftIcon/;
    my $right = $a =~ /rightIcon/;
    my $full  = $a =~ /isFullWidth/;
    my $disN  = ($a =~ /isDisabled/) && ($a !~ /isLoading/);
    print "rule/btn-no-size-md\tsize=\"md\" is the default — remove it: <Button $snip>\n" if $md;
    print "rule/btn-sm-secondary-only\tsize=\"sm\" only on a secondary bulk-bar button: <Button $snip>\n" if $sm && !$sec;
    print "rule/btn-danger-no-icon\tdanger buttons are text-only, no icon: <Button $snip>\n" if $dang && ($left || $right);
    print "rule/btn-sm-dropdown-only\tsm button may only carry a rightIcon dropdown chevron, no leftIcon: <Button $snip>\n" if $sm && $left;
    print "rule/btn-no-full-width\tno isFullWidth buttons (full-width is responsive-only): <Button $snip>\n" if $full;
    print "rule/btn-no-disabled-validation\tdont disable to signal not-ready; keep clickable + inline error (isLoading lock is the only allowed disable): <Button $snip>\n" if $disN;
  }
' "$FILE" 2>/dev/null)
if [ -n "$BTN" ]; then
  while IFS=$'\t' read -r rid msg; do
    [ -z "$rid" ] && continue
    VIOLATIONS+=("$rid — $msg")
  done <<< "$BTN"
fi

# rule/btn-danger-confirm — a danger button with an onClick must open a confirm Modal.
# Heuristic: file has <Button variant="danger" … onClick …> but no <Modal.
if perl -0777 -ne 'exit 1 unless /<Button\b[^>]*variant\s*=\s*["'"'"']danger["'"'"'][^>]*onClick/s; exit 0' "$FILE" 2>/dev/null && ! grep -qE '<Modal[ >]' "$FILE" 2>/dev/null; then
  LINES=$(grep -nE 'variant\s*=\s*["'"'"']danger["'"'"']' "$FILE" | head -3 | sed 's/^/    /')
  VIOLATIONS+=("rule/btn-danger-confirm — a danger action must open a confirm <Modal> (size md, UXW copy), not run directly on click:\n$LINES")
fi

# rule/toast-not-for-errors — errors go inline, toast is success/info only. Heuristic.
if grep -niE '(errorToast|toast\.error|type=["'"'"']error["'"'"'].*Toast|Toast.*type=["'"'"']error)' "$FILE" 2>/dev/null | grep -vq 'pixel-police-allow-toast-error'; then
  LINES=$(grep -niE '(errorToast|toast\.error|type=["'"'"']error["'"'"'])' "$FILE" | grep -v 'pixel-police-allow-toast-error' | head -3 | sed 's/^/    /')
  VIOLATIONS+=("rule/form-errors-inline — validation/errors render inline near the field, never as a toast (toast is success/info only):\n$LINES")
fi

if [ ${#VIOLATIONS[@]} -gt 0 ]; then
  MSG="PIXEL-POLICE 🚨 ${FILE}  (rules: docs/design/RULES.md)"
  for v in "${VIOLATIONS[@]}"; do
    MSG="${MSG}\n• ${v}"
  done
  jq -n --arg ctx "$MSG" \
    '{"hookSpecificOutput":{"hookEventName":"PostToolUse","additionalContext":$ctx}}'
fi

exit 0
