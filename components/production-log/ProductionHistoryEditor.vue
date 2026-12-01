<!--
  생산일지(HISTORY) 입력 — 그날 생산 회차 줄 + 그날 합계
  (docs/design/production-log-api.md «12-01 추가 — 생산일지(HISTORY)» · 칸 순서 = 제조사 «월간 생산이력» 엑셀)

  - log: 편집용 사본 (historyRows 를 직접 고친다 — 저장은 화면이 전체 줄을 PUT)
  - 계산 칸(생산수량·불량·합계·양품㎡)은 입력 중 바로 계산해 보여 주고,
    저장된 그대로일 때(serverValues=true)는 서버가 준 값을 보여 준다.
  - 일지가 하루 한 장이라 «작업일자» 칸은 줄마다 반복하지 않는다.
-->
<template>
  <div class="history-editor">
    <!-- ───── 넓은 화면: 엑셀과 같은 칸 순서 (상자 안에서만 가로 스크롤) ───── -->
    <div v-if="!narrow" class="pl-table-wrap">
      <table class="pl-table hist-table">
        <thead>
          <tr>
            <th rowspan="2" class="sticky-no">No</th>
            <th rowspan="2">발포시간<br>(m/min)</th>
            <th rowspan="2">속도RPM<br>(m/min)</th>
            <th rowspan="2">주입밀도<br>(kg/㎥)</th>
            <th rowspan="2">범주</th>
            <th rowspan="2">폭<br>(mm)</th>
            <th rowspan="2">길이<br>(mm)</th>
            <th rowspan="2">두께<br>(mm)</th>
            <th rowspan="2">생산<br>수량</th>
            <th rowspan="2" class="g-input">양품<br>수량</th>
            <th rowspan="2">불량<br>수량</th>
            <th colspan="6">불량 유형</th>
            <th rowspan="2">특이사항</th>
            <th colspan="8" class="g-resin">원액사용량</th>
            <th rowspan="2">양품㎡<br><span class="th-note">(화면 전용)</span></th>
            <th v-if="!readonly" rowspan="2" />
          </tr>
          <tr>
            <th v-for="f in HISTORY_DEFECT_FIELDS" :key="f.key">{{ f.label }}</th>
            <th v-for="f in HISTORY_MATERIAL_FIELDS" :key="f.key" class="g-resin">{{ f.label }}</th>
            <th class="g-resin">합계</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="rows.length === 0">
            <td :colspan="readonly ? 27 : 28" class="pl-empty">
              {{ readonly ? '입력된 회차가 없습니다.' : '[+ 줄 추가]로 생산 회차를 입력하세요.' }}
            </td>
          </tr>
          <tr v-for="(r, i) in rows" :key="i">
            <td class="no sticky-no">{{ i + 1 }}</td>
            <td class="w-xs"><ProductionNumInput v-model="r.foamMinutes" :readonly="readonly" label="발포시간" /></td>
            <td class="w-xs"><ProductionNumInput v-model="r.speedRpm" :readonly="readonly" label="속도RPM" /></td>
            <td class="w-xs"><ProductionNumInput v-model="r.injectionDensity" :readonly="readonly" label="주입밀도" /></td>
            <td class="w-lg">
              <select v-model="r.productNameId" class="pl-in text" :disabled="readonly" aria-label="범주">
                <option :value="null">{{ r.productName ? `${r.productName} (목록에 없음)` : '선택' }}</option>
                <option v-for="p in nameOptions(r.productNameId)" :key="p.productNameId!" :value="p.productNameId">
                  {{ p.name }}{{ p.useYn === 'N' ? ' (사용 안 함)' : '' }}
                </option>
              </select>
            </td>
            <td class="w-sm"><ProductionNumInput v-model="r.widthMm" :readonly="readonly" label="폭" /></td>
            <td class="w-sm"><ProductionNumInput v-model="r.lengthMm" :readonly="readonly" label="길이" /></td>
            <td class="w-xs"><ProductionNumInput v-model="r.thicknessMm" :readonly="readonly" label="두께" /></td>
            <td class="pl-calc">{{ fmtNum(c(i).totalQty, 0) }}</td>
            <td class="w-xs"><ProductionNumInput v-model="r.goodQty" integer :readonly="readonly" label="양품수량" /></td>
            <td class="pl-calc">{{ fmtNum(c(i).badQty, 0) }}</td>
            <td v-for="f in HISTORY_DEFECT_FIELDS" :key="f.key" class="w-xs">
              <ProductionNumInput v-model="r[f.key]" integer :readonly="readonly" :label="`불량 ${f.label}`" />
            </td>
            <td class="w-lg"><input v-model="r.remark" class="pl-in text" maxlength="200" :readonly="readonly" aria-label="특이사항"></td>
            <td v-for="f in HISTORY_MATERIAL_FIELDS" :key="f.key" class="w-sm">
              <ProductionNumInput v-model="r[f.key]" :readonly="readonly" :label="f.label" />
            </td>
            <td class="pl-calc strong">{{ fmtNum(c(i).materialTotal, 3) }}</td>
            <td class="pl-calc">{{ fmtNum(c(i).goodM2, 2) }}</td>
            <td v-if="!readonly" class="row-actions">
              <button type="button" class="pl-icon-btn" :aria-label="`${i + 1}번 줄 삭제`" title="줄 삭제" @click="removeRow(i)">
                <i class="fas fa-trash-alt" />
              </button>
            </td>
          </tr>
        </tbody>
        <tfoot v-if="rows.length > 0">
          <tr>
            <td class="sticky-no total-label">합계</td>
            <td>{{ fmtNum(totals.foamMinutes, 2) }}</td>
            <td colspan="6" />
            <td>{{ fmtNum(totals.totalQty, 0) }}</td>
            <td>{{ fmtNum(totals.goodQty, 0) }}</td>
            <td>{{ fmtNum(totals.badQty, 0) }}</td>
            <td v-for="f in HISTORY_DEFECT_FIELDS" :key="f.key">{{ fmtNum(totals[f.key], 0) }}</td>
            <td />
            <td v-for="f in HISTORY_MATERIAL_FIELDS" :key="f.key">{{ fmtNum(totals[f.key], 3) }}</td>
            <td>{{ fmtNum(totals.materialTotal, 3) }}</td>
            <td>{{ fmtNum(totals.goodM2, 2) }}</td>
            <td v-if="!readonly" />
          </tr>
        </tfoot>
      </table>
    </div>

    <!-- ───── 좁은 화면: 줄마다 카드 (작업 / 수량·불량 / 원액 접기) ───── -->
    <div v-else>
      <div v-if="rows.length === 0" class="pl-empty">
        {{ readonly ? '입력된 회차가 없습니다.' : '[+ 줄 추가]로 생산 회차를 입력하세요.' }}
      </div>
      <div v-for="(r, i) in rows" :key="i" class="pl-card">
        <div class="pl-card-head">
          <span class="card-title">{{ i + 1 }}회차 · {{ nameOf(r) }}<template v-if="r.thicknessMm !== null"> · {{ fmtNum(r.thicknessMm) }}T</template></span>
          <button v-if="!readonly" type="button" class="pl-icon-btn" :aria-label="`${i + 1}번 줄 삭제`" @click="removeRow(i)">
            <i class="fas fa-trash-alt" />
          </button>
        </div>

        <div class="grp-title">작업</div>
        <div class="pl-grid">
          <label class="pl-field"><span>발포시간</span><ProductionNumInput v-model="r.foamMinutes" :readonly="readonly" label="발포시간" /></label>
          <label class="pl-field"><span>속도RPM</span><ProductionNumInput v-model="r.speedRpm" :readonly="readonly" label="속도RPM" /></label>
          <label class="pl-field"><span>주입밀도(kg/㎥)</span><ProductionNumInput v-model="r.injectionDensity" :readonly="readonly" label="주입밀도" /></label>
          <label class="pl-field">
            <span>범주</span>
            <select v-model="r.productNameId" class="pl-in text" :disabled="readonly">
              <option :value="null">{{ r.productName ? `${r.productName} (목록에 없음)` : '선택' }}</option>
              <option v-for="p in nameOptions(r.productNameId)" :key="p.productNameId!" :value="p.productNameId">{{ p.name }}</option>
            </select>
          </label>
          <label class="pl-field"><span>폭(mm)</span><ProductionNumInput v-model="r.widthMm" :readonly="readonly" label="폭" /></label>
          <label class="pl-field"><span>길이(mm)</span><ProductionNumInput v-model="r.lengthMm" :readonly="readonly" label="길이" /></label>
          <label class="pl-field"><span>두께(mm)</span><ProductionNumInput v-model="r.thicknessMm" :readonly="readonly" label="두께" /></label>
        </div>

        <div class="pl-sub">
          <div class="grp-title">수량·불량</div>
          <div class="pl-grid">
            <label class="pl-field"><span>양품수량</span><ProductionNumInput v-model="r.goodQty" integer :readonly="readonly" label="양품수량" /></label>
            <label v-for="f in HISTORY_DEFECT_FIELDS" :key="f.key" class="pl-field">
              <span>불량 {{ f.label }}</span>
              <ProductionNumInput v-model="r[f.key]" integer :readonly="readonly" :label="`불량 ${f.label}`" />
            </label>
            <div class="pl-field"><span>생산수량</span><div class="pl-calc-box">{{ fmtNum(c(i).totalQty, 0) }}</div></div>
            <div class="pl-field"><span>불량수량</span><div class="pl-calc-box">{{ fmtNum(c(i).badQty, 0) }}</div></div>
            <div class="pl-field"><span>양품㎡</span><div class="pl-calc-box">{{ fmtNum(c(i).goodM2, 2) }}</div></div>
          </div>
          <label class="pl-field remark-field">
            <span>특이사항</span>
            <input v-model="r.remark" class="pl-in text" maxlength="200" :readonly="readonly">
          </label>
        </div>

        <div class="pl-sub">
          <button
            type="button"
            class="grp-toggle"
            :aria-expanded="isResinOpen(r)"
            @click="toggleResin(r)"
          >
            <span>원액사용량 <b class="toggle-sum">합계 {{ fmtNum(c(i).materialTotal, 3) }}</b></span>
            <i class="fas" :class="isResinOpen(r) ? 'fa-chevron-up' : 'fa-chevron-down'" />
          </button>
          <div v-if="isResinOpen(r)" class="pl-grid resin-grid">
            <label v-for="f in HISTORY_MATERIAL_FIELDS" :key="f.key" class="pl-field">
              <span>{{ f.label }}</span>
              <ProductionNumInput v-model="r[f.key]" :readonly="readonly" :label="f.label" />
            </label>
            <div class="pl-field"><span>합계</span><div class="pl-calc-box"><b>{{ fmtNum(c(i).materialTotal, 3) }}</b></div></div>
          </div>
        </div>
      </div>

      <div v-if="rows.length > 0" class="pl-card totals-card">
        <div class="pl-card-head">그날 합계 ({{ rows.length }}회차)</div>
        <div class="pl-grid">
          <div class="pl-field"><span>발포시간</span><div class="pl-calc-box">{{ fmtNum(totals.foamMinutes, 2) }}</div></div>
          <div class="pl-field"><span>생산수량</span><div class="pl-calc-box">{{ fmtNum(totals.totalQty, 0) }}</div></div>
          <div class="pl-field"><span>양품 / 불량</span><div class="pl-calc-box">{{ fmtNum(totals.goodQty, 0) }} / {{ fmtNum(totals.badQty, 0) }}</div></div>
          <div class="pl-field"><span>양품㎡</span><div class="pl-calc-box">{{ fmtNum(totals.goodM2, 2) }}</div></div>
          <div class="pl-field"><span>원액 합계</span><div class="pl-calc-box"><b>{{ fmtNum(totals.materialTotal, 3) }}</b></div></div>
        </div>
      </div>
    </div>

    <div v-if="!readonly" class="add-row">
      <button type="button" class="pl-btn" @click="addRow">
        <i class="fas fa-plus" /> 줄 추가
      </button>
      <button type="button" class="pl-btn" :disabled="rows.length === 0" @click="copyLastRow">
        <i class="fas fa-copy" /> 윗줄 복사
      </button>
      <span class="pl-muted">줄 추가는 윗줄의 범주·규격·속도·밀도를 이어받고, 윗줄 복사는 수량·원액까지 그대로 복사합니다.</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import ProductionNumInput from './ProductionNumInput.vue'
import {
  fmtNum, calcHistoryRow, sumHistoryRows, HISTORY_DEFECT_FIELDS, HISTORY_MATERIAL_FIELDS
} from '~/services/production-log.service'
import type { HistoryRow, HistoryTotals, ProductionLog, ProductName } from '~/services/production-log.service'

interface Props {
  log: ProductionLog
  productNames?: ProductName[]
  readonly?: boolean
  narrow?: boolean
  /** 저장된 그대로인지 — true 면 계산 칸에 서버 값을 보여 준다 */
  serverValues?: boolean
}
const props = withDefaults(defineProps<Props>(), {
  productNames: () => [],
  readonly: false,
  narrow: false,
  serverValues: false
})

/** 화면이 normalize 에서 historyRows 를 늘 배열로 채워 준다 */
const rows = computed<HistoryRow[]>(() => props.log.historyRows ?? [])

type CalcValues = ReturnType<typeof calcHistoryRow>

function c (i: number): CalcValues {
  const r = rows.value[i]
  if (props.serverValues && r.badQty !== undefined && r.badQty !== null) {
    return {
      badQty: r.badQty,
      totalQty: r.totalQty ?? null,
      materialTotal: r.materialTotal ?? null,
      goodM2: r.goodM2 ?? null
    } as CalcValues
  }
  return calcHistoryRow(r)
}

const totals = computed<HistoryTotals>(() => {
  if (props.serverValues && props.log.historyTotals) { return props.log.historyTotals }
  return sumHistoryRows(rows.value)
})

function nameOptions (selectedId: number | null): ProductName[] {
  return props.productNames.filter(p => p.useYn === 'Y' || p.productNameId === selectedId)
}

function nameOf (r: HistoryRow): string {
  return props.productNames.find(p => p.productNameId === r.productNameId)?.name ?? r.productName ?? '범주 미선택'
}

// ───── 원액 접기 (휴대폰 카드) — 줄 객체 기준으로 기억 ─────
const openResin = ref(new Set<HistoryRow>())
const isResinOpen = (r: HistoryRow) => openResin.value.has(r)
function toggleResin (r: HistoryRow) {
  if (openResin.value.has(r)) { openResin.value.delete(r) } else { openResin.value.add(r) }
}

// ───── 줄 추가·복사·삭제 ─────

function emptyRow (): HistoryRow {
  return {
    foamMinutes: null,
    speedRpm: null,
    injectionDensity: null,
    productNameId: null,
    productName: null,
    widthMm: null,
    lengthMm: null,
    thicknessMm: null,
    goodQty: null,
    defectRelease: null,
    defectBroken: null,
    defectUnfilled: null,
    defectShrink: null,
    defectCrack: null,
    defectEtc: null,
    remark: null,
    mdiKg: null,
    polyolKg: null,
    cat1Kg: null,
    cat2Kg: null,
    pentaneKg: null,
    nitrogenM3: null,
    waterKg: null
  }
}

/** 편집 대상 줄 배열 — 화면(normalize)이 늘 배열로 채워 주므로 그 배열을 직접 고친다 */
function ensureRows (): HistoryRow[] {
  return props.log.historyRows ?? []
}

/** 새 줄 — 윗줄의 범주·규격·속도·밀도를 이어받는다. 첫 줄이면 사용 중인 첫 범주 */
function addRow () {
  const list = ensureRows()
  const last = list[list.length - 1]
  const row = emptyRow()
  if (last) {
    row.speedRpm = last.speedRpm
    row.injectionDensity = last.injectionDensity
    row.productNameId = last.productNameId
    row.productName = last.productName ?? null
    row.widthMm = last.widthMm
    row.lengthMm = last.lengthMm
    row.thicknessMm = last.thicknessMm
  } else {
    row.productNameId = props.productNames.find(p => p.useYn === 'Y')?.productNameId ?? null
  }
  list.push(row)
}

/** 윗줄의 입력값을 통째로 복사 (id·계산값은 빼고) */
function copyLastRow () {
  const list = ensureRows()
  const last = list[list.length - 1]
  if (!last) { return }
  const row = emptyRow()
  ;(Object.keys(row) as (keyof HistoryRow)[]).forEach((k) => {
    (row as unknown as Record<string, unknown>)[k] = last[k] ?? null
  })
  list.push(row)
}

function removeRow (i: number) {
  const list = ensureRows()
  const [removed] = list.splice(i, 1)
  if (removed) { openResin.value.delete(removed) }
}
</script>

<style scoped>
@import '@/assets/css/admin-common.css';
@import '@/assets/css/production-log.css';

.history-editor { min-width: 0; }
.hist-table thead th { line-height: 1.25; }
.th-note { font-size: 0.68rem; font-weight: 500; color: #6b7280; }

/* 가로 스크롤해도 줄 번호는 보이게 */
.hist-table .sticky-no {
  position: sticky;
  left: 0;
  z-index: 2;
  min-width: 40px;
}
.hist-table tbody td.sticky-no { background: #f9fafb; }
.hist-table tfoot td.sticky-no { background: #fef3c7; }
.hist-table thead th.sticky-no { z-index: 3; }
.total-label { text-align: center !important; }
.row-actions { text-align: center; white-space: nowrap; }

.card-title { min-width: 0; overflow-wrap: anywhere; }
.grp-title { font-size: 0.8rem; font-weight: 700; color: #1d4ed8; margin-bottom: 6px; }
.remark-field { margin-top: 8px; }
.grp-toggle {
  width: 100%;
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 4px;
  border: none;
  background: transparent;
  font-size: 0.85rem;
  font-weight: 700;
  color: #1d4ed8;
  cursor: pointer;
  text-align: left;
}
.toggle-sum { margin-left: 6px; color: #111827; font-weight: 600; }
.resin-grid { margin-top: 6px; }
.totals-card { background: #fffbeb; }

.add-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin: 10px 0 4px;
}
</style>
