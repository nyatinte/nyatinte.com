<script lang="ts">
  import "../../styles/page-shell.css";
  import Layout from "../../../routes/+layout.svelte";
  import { favorites } from "../../favorites/favorites";
  import CorkBoard from "./cork-board.svelte";
</script>

<Layout>
  <div class="page-shell"><CorkBoard {favorites} /></div>
</Layout>
