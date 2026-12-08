import { createSignal, Show } from "solid-js";
import "./iceberg-scene.css";

export function IcebergScene() {
  const [adultTaps, setAdultTaps] = createSignal(0);
  const [chickTaps, setChickTaps] = createSignal(0);
  const [message, setMessage] = createSignal("");

  return (
    <div class="landscape">
      <div class="stage">
        <div aria-hidden="true" class="aurora" />
        <div aria-hidden="true" class="sky">
          <div class="orbit">
            <svg aria-hidden="true" class="sun" viewBox="0 0 64 64">
              <circle cx="32" cy="32" fill="var(--home-sun)" r="17" />
              <path
                d="M32 3v8 M32 53v8 M3 32h8 M53 32h8 M11.5 11.5l5.7 5.7 M46.8 46.8l5.7 5.7 M52.5 11.5l-5.7 5.7 M17.2 46.8l-5.7 5.7"
                fill="none"
                stroke="var(--home-sun)"
                stroke-linecap="round"
                stroke-width="3"
              />
            </svg>
            <span class="moon" />
          </div>
        </div>
        <svg
          aria-hidden="true"
          class="art clouds cloud-left"
          preserveAspectRatio="xMidYMid slice"
          viewBox="0 0 1440 900"
        >
          <path d="M615 296 C625 285 640 284 652 290 C664 274 686 273 700 287 C713 282 727 286 735 296Z" />
        </svg>
        <svg
          aria-hidden="true"
          class="art clouds cloud-right"
          preserveAspectRatio="xMidYMid slice"
          viewBox="0 0 1440 900"
        >
          <path d="M880 251 C891 241 904 240 915 245 C927 231 948 232 960 244 C973 239 987 242 996 251Z" />
        </svg>
        <svg
          aria-hidden="true"
          class="art scene-back"
          preserveAspectRatio="xMidYMid slice"
          viewBox="0 0 1440 900"
        >
          <path
            class="far-ice"
            d="M0 480 L101 452 184 455 256 416 341 421 408 368 507 381 554 349 685 361 770 324 880 333 948 308 1068 320 1168 293 1267 314 1370 302 1440 326 V700 H0Z"
          />
          <path
            class="far-light"
            d="M256 416 L341 421 408 368 507 381 554 349 685 361 640 398 551 393 503 420 413 405 366 438Z M770 324 L880 333 948 308 1068 320 1168 293 1139 354 1028 368 965 348 889 385 825 369Z M1267 314 L1370 302 1440 326 V365 L1374 347 1327 365Z"
          />
        </svg>
        <svg
          aria-hidden="true"
          class="art scene-middle"
          preserveAspectRatio="xMidYMid slice"
          viewBox="0 0 1440 900"
        >
          <path class="sea" d="M0 532 Q351 497 706 523 T1440 516 V900 H0Z" />
          <path
            class="distant-ice"
            d="M0 555 Q121 538 228 553 L333 546 391 564 341 580 219 582 130 595 0 585Z M1000 542 L1101 525 1178 538 1261 531 1440 549 V582 L1350 584 1294 572 1206 582 1140 569 1080 581Z"
          />
        </svg>
        <svg
          aria-hidden="true"
          class="art scene-front"
          preserveAspectRatio="xMidYMid slice"
          viewBox="0 0 1440 900"
        >
          <g transform="translate(0 12)">
            <Show keyed when={adultTaps() + 1}>
              {(taps) => (
                <image
                  class={{ bouncing: taps > 1 }}
                  height="184"
                  href="/images/adult-penguin.png"
                  width="150.6"
                  x="811.4"
                  y="390"
                />
              )}
            </Show>
            <Show keyed when={chickTaps() + 1}>
              {(taps) => (
                <image
                  class={{ bouncing: taps > 1 }}
                  height="118"
                  href="/images/chick-penguin.png"
                  width="83.3"
                  x="742"
                  y="456"
                />
              )}
            </Show>
            <path
              class="glacier"
              d="M0 643 L170 590 278 606 430 546 568 568 680 525 777 535 862 550 930 546 1060 580 1190 556 1320 576 1440 603 V900 H0Z"
            />
            <path
              class="ice-depth"
              d="M278 606 L430 546 370 641 319 704 232 720Z M680 525 L777 535 862 550 885 620 815 678 752 647 641 604Z M1190 556 L1320 576 1240 625 1200 685 1137 634Z"
            />
            <path
              class="ice-facet"
              d="M0 643 L170 590 278 606 214 666 92 701 0 684Z M430 546 L568 568 680 525 641 604 532 631 478 602 370 641Z M930 546 L1060 580 1190 556 1137 634 1024 649 977 603 885 620Z M1320 576 L1440 603 V668 L1372 641 1315 661 1240 625Z"
            />
            <path
              class="ice-surface"
              d="M0 827 L191 770 348 793 492 752 633 782 510 900 H0Z M720 900 L899 780 1044 797 1199 759 1440 802 V900Z"
            />
          </g>
        </svg>
        <button
          aria-label="親ペンギンをバウンス"
          class="penguin adult"
          onClick={() => {
            const next = adultTaps() + 1;
            setAdultTaps(next);
            setMessage(`親ペンギンを押しました（${next}回）`);
          }}
          type="button"
        />
        <button
          aria-label="子ペンギンをバウンス"
          class="penguin chick"
          onClick={() => {
            const next = chickTaps() + 1;
            setChickTaps(next);
            setMessage(`子ペンギンを押しました（${next}回）`);
          }}
          type="button"
        />
      </div>
      <span aria-live="polite" class="sr-only">
        {message()}
      </span>
    </div>
  );
}
