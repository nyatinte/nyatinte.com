<script lang="ts">
  import Layout from "../../../routes/+layout.svelte";
  import { favorites } from "../../favorites/favorites";
  import CorkBoard from "./cork-board.svelte";
</script>

<Layout>
  <CorkBoard {favorites} />
</Layout>
