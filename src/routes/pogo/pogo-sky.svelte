<script lang="ts">
  import PogoFlora from "./pogo-flora.svelte";
  import "./pogo-sky.css";
</script>

<div aria-hidden="true" class="pogo-sky">
  <PogoFlora />
  <div class="pogo-sky-cloud pogo-sky-cloud-one">
    <svg viewBox="0 0 120 36">
      <ellipse cx="28" cy="26" rx="24" ry="9" />
      <ellipse cx="52" cy="18" rx="22" ry="12" />
      <ellipse cx="78" cy="22" rx="24" ry="11" />
      <ellipse cx="96" cy="28" rx="20" ry="8" />
    </svg>
  </div>
  <div class="pogo-sky-cloud pogo-sky-cloud-two">
    <svg viewBox="0 0 120 36">
      <ellipse cx="26" cy="27" rx="20" ry="8" />
      <ellipse cx="48" cy="20" rx="24" ry="12" />
      <ellipse cx="74" cy="24" rx="26" ry="11" />
      <ellipse cx="96" cy="29" rx="18" ry="7" />
    </svg>
  </div>
  <div class="pogo-sky-cloud pogo-sky-cloud-three">
    <svg viewBox="0 0 120 36">
      <ellipse cx="30" cy="25" rx="26" ry="10" />
      <ellipse cx="60" cy="16" rx="20" ry="11" />
      <ellipse cx="84" cy="25" rx="22" ry="9" />
    </svg>
  </div>
  <svg
    class="pogo-sky-hills"
    preserveAspectRatio="xMidYMax slice"
    viewBox="0 0 1440 320"
  >
    <path
      class="pogo-sky-hill-back"
      d="M0 208 L96 176 L168 190 L248 148 L332 166 L404 132 L492 158 L566 108 L648 146 L716 122 L798 156 L872 128 L958 162 L1036 138 L1122 168 L1204 146 L1288 176 L1364 158 L1440 184 V320 H0 Z"
    />
    <path
      class="pogo-sky-hill-front"
      d="M0 252 L120 220 L216 238 L304 200 L392 230 L486 206 L574 240 L664 214 L758 246 L852 220 L946 252 L1038 226 L1130 256 L1224 232 L1316 262 L1404 240 L1440 248 V320 H0 Z"
    />
  </svg>
</div>
