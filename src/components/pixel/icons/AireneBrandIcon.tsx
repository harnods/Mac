import { type SVGProps } from 'react';

export interface AireneBrandIconProps extends Omit<SVGProps<SVGSVGElement>, 'width' | 'height'> {
  size?: number;
}

/**
 * Pixel 3's `airene-brand` icon — Mekari's Airene (AI) mark, a two-tone
 * brand-purple (#651FFF) sparkle. Sourced verbatim from the official icon set
 * (`https://cdn.mekari.design/icons/airene-brand.svg`, the same asset
 * `<MpIcon name="airene-brand" />` renders), inlined so it's self-contained and
 * needs no runtime CDN fetch. It's a fixed-color special icon (not
 * `currentColor`), so its purple stays brand-correct regardless of context.
 */
export function AireneBrandIcon({ size = 24, ...rest }: AireneBrandIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      {...rest}
    >
      <path
        d="M16.1538 12.3264L15.5874 12.2544C13.5799 11.9981 12.001 10.4162 11.7467 8.40868L11.6788 7.87362C11.5683 6.99705 10.7049 6.40625 9.79591 6.40625C8.89704 6.40625 8.03567 6.97273 7.92015 7.84626L7.8482 8.41274C7.59181 10.4202 6.00993 11.9991 4.00243 12.2534L3.46737 12.3213C2.57154 12.4379 2 13.2952 2 14.2042C2 15.1132 2.54114 15.9705 3.44001 16.0799L4.00649 16.1519C6.01399 16.4083 7.59283 17.9902 7.84718 19.9977L7.91508 20.5327C8.02554 21.4448 8.88893 22.0001 9.79793 22.0001C10.6968 22.0001 11.5693 21.388 11.6737 20.5601L11.7456 19.9936C12.002 17.9861 13.5839 16.4073 15.5914 16.1529L16.1265 16.085C17.0274 15.9705 17.5938 15.1112 17.5938 14.2022C17.5938 13.2932 17.0284 12.4358 16.1538 12.3264Z"
        fill="#651FFF"
      />
      <path
        d="M21.2795 4.96007L20.9968 4.92359C19.9936 4.79489 19.2031 4.00446 19.0765 3.00122L19.043 2.73368C18.9873 2.29489 18.5556 2 18.1016 2C17.6516 2 17.222 2.28273 17.1632 2.72051L17.1267 3.00324C16.998 4.00649 16.2076 4.79692 15.2043 4.92359L14.9368 4.95703C14.4889 5.01581 14.2031 5.44447 14.2031 5.89846C14.2031 6.35245 14.4737 6.78212 14.9236 6.83685L15.2064 6.87333C16.2096 7.00203 17 7.79246 17.1267 8.7957L17.1602 9.06323C17.2149 9.51925 17.6476 9.79692 18.1016 9.79692C18.5515 9.79692 18.9873 9.49088 19.04 9.07641L19.0765 8.79368C19.2052 7.79043 19.9956 7 20.9988 6.87333L21.2664 6.83989C21.7173 6.78314 22 6.35245 22 5.89846C22 5.44447 21.7173 5.01581 21.2795 4.96007Z"
        fill="#651FFF"
      />
    </svg>
  );
}
