<!--
  회차 배분 도우미 (엑셀 «계산공식/복붙» 보조표 대체)

  한 번 돌린 원액(시간·원료 kg)을 규격별 생산 수량 비율로 나눠 회차 줄을 만든다.
  계산은 서버(POST /calc/split)가 한다. 결과는 저장되지 않고, [회차로 넣기]를 누르면
  일지 회차 줄 뒤에 붙는다 → 일지 [저장]을 눌러야 저장된다.
-->
<template>
  <Teleport to="body">
    <div v-if="open" class="pl-modal-overlay" @click.self="emit('close')">
      <div class="pl-modal wide" role="dialog" aria-modal="true">
        <div class="pl-modal-head">
          <span>회차 배분 도우미</span>
          <button type="button" class="pl-icon-btn" aria-label="닫기" @click="emit('close')">
            <i class="fas fa-times" />
          </button>
        </div>
        <div class="pl-modal-body">
          <p class="pl-muted intro">
            ① 전체 시간과 원료 투입량(kg)을 넣고 ② 규격별 생산 수량을 넣은 뒤 [계산]을 누르세요.
            시간·원료는 수량 비율로 나뉘고(질소 bar 는 나누지 않음), 시각은 이어 붙여집니다.
          </p>

          <div class="block-title">① 전체</div>
          <div class="pl-grid four">
            <label class="pl-field"><span>시작</span><input v-model="form.startTime" type="time" class="pl-in text"></label>
            <label class="pl-field"><span>종료</span><input v-model="form.endTime" type="time" class="pl-in text"></label>
            <label class="pl-field"><span>또는 가동시간(분)</span><ProductionNumInput v-model="form.runMinutes" label="가동시간" /></label>
            <div class="pl-field hint"><span>&nbsp;</span><small class="pl-muted">가동시간을 넣으면 시각보다 우선합니다.</small></div>
            <label v-for="f in KG_FIELDS" :key="f.key" class="pl-field">
              <span>{{ f.label }}</span>
              <ProductionNumInput v-model="form[f.key]" :label="f.label" />
            </label>
          </div>

          <div class="block-title">② 규격별 수량</div>
          <div class="pl-table-wrap">
            <table class="pl-table split-table">
              <thead>
                <tr>
                  <th>수량(매)</th>
                  <th>품명</th>
                  <th>폭</th>
                  <th>길이</th>
                  <th>두께</th>
                  <th>코드</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, i) in form.rows" :key="i">
                  <td class="w-sm"><ProductionNumInput v-model="row.quantity" label="수량" /></td>
                  <td class="w-lg">
                    <select v-model="row.productNameId" class="pl-in text" aria-label="품명">
                      <option :value="null">선택</option>
                      <option v-for="p in activeNames" :key="p.productNameId!" :value="p.productNameId">{{ p.name }}</option>
                    </select>
                  </td>
                  <td class="w-sm"><ProductionNumInput v-model="row.widthMm" label="폭" /></td>
                  <td class="w-sm"><ProductionNumInput v-model="row.lengthMm" label="길이" /></td>
                  <td class="w-xs"><ProductionNumInput v-model="row.thicknessMm" label="두께" /></td>
                  <td class="w-sm"><input v-model="row.code" class="pl-in text" aria-label="코드"></td>
                  <td class="text-center">
                    <button type="button" class="pl-icon-btn" :disabled="form.rows.length <= 1" aria-label="행 삭제" @click="form.rows.splice(i, 1)">
                      <i class="fas fa-trash-alt" />
                    </button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <button type="button" class="pl-btn small add" @click="addRow"><i class="fas fa-plus" /> 규격 추가</button>

          <p v-if="error" class="err">{{ error }}</p>

          <template v-if="result">
            <div class="block-title">③ 결과 <span class="pl-muted">합계 {{ fmtNum(result.totalQuantity, 0) }}매 · {{ fmtNum(result.totalMinutes, 2) }}분</span></div>
            <div class="pl-table-wrap">
              <table class="pl-table">
                <thead>
                  <tr>
                    <th>비율</th>
                    <th>시작</th>
                    <th>종료</th>
                    <th>가동(분)</th>
                    <th>MDI</th>
                    <th>폴리올</th>
                    <th>촉매1</th>
                    <th>촉매2</th>
                    <th>펜탄</th>
                    <th>물</th>
                    <th>합계(kg)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(r, i) in result.rows" :key="i">
                    <td class="pl-calc">{{ fmtRate(r.ratio) }}</td>
                    <td class="pl-calc">{{ hhmm(r.startTime) }}</td>
                    <td class="pl-calc">{{ hhmm(r.endTime) }}</td>
                    <td class="pl-calc">{{ fmtNum(r.runMinutes, 2) }}</td>
                    <td class="pl-calc">{{ fmtNum(r.mdiKg, 3) }}</td>
                    <td class="pl-calc">{{ fmtNum(r.polyolKg, 3) }}</td>
                    <td class="pl-calc">{{ fmtNum(r.cat1Kg, 3) }}</td>
                    <td class="pl-calc">{{ fmtNum(r.cat2Kg, 3) }}</td>
                    <td class="pl-calc">{{ fmtNum(r.pentaneKg, 3) }}</td>
                    <td class="pl-calc">{{ fmtNum(r.waterKg, 3) }}</td>
                    <td class="pl-calc strong">{{ fmtNum(r.totalKg, 3) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </template>
        </div>
        <div class="pl-modal-foot">
          <button type="button" class="pl-btn" @click="emit('close')">닫기</button>
          <button type="button" class="pl-btn" :disabled="busy" @click="calculate">
            <i v-if="busy" class="fas fa-spinner fa-spin" /> 계산
          </button>
          <button type="button" class="pl-btn primary" :disabled="!result || busy" @click="apply">
            회차로 넣기
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ProductionNumInput from './ProductionNumInput.vue'
import { productionLogService, fmtNum, fmtRate, hhmm } from '~/services/production-log.service'
import type { ProductName, ResinRun, SplitRequest, SplitResponse, SplitRowInput } from '~/services/production-log.service'

interface Props {
  open: boolean
  productNames?: ProductName[]
  /** 생성할 회차의 날짜 (일지 생산일자) */
  runDate: string
}
const props = withDefaults(defineProps<Props>(), { productNames: () => [] })

const emit = defineEmits<{ close: [], apply: [runs: ResinRun[]] }>()

type KgKey = 'mdiKg' | 'polyolKg' | 'cat1Kg' | 'cat2Kg' | 'pentaneKg' | 'nitrogenBar' | 'waterKg'
const KG_FIELDS: { key: KgKey, label: string }[] = [
  { key: 'mdiKg', label: 'MDI(kg)' },
  { key: 'polyolKg', label: '폴리올(kg)' },
  { key: 'cat1Kg', label: '촉매1(kg)' },
  { key: 'cat2Kg', label: '촉매2(kg)' },
  { key: 'pentaneKg', label: '펜탄(kg)' },
  { key: 'waterKg', label: '물(kg)' },
  { key: 'nitrogenBar', label: '질소(bar)' }
]

const emptyRow = (): SplitRowInput => ({ quantity: null, productNameId: null, widthMm: null, lengthMm: null, thicknessMm: null, code: null })
const emptyForm = (): SplitRequest => ({
  startTime: null, endTime: null, runMinutes: null,
  mdiKg: null, polyolKg: null, cat1Kg: null, cat2Kg: null, pentaneKg: null, nitrogenBar: null, waterKg: null,
  rows: [emptyRow(), emptyRow()]
})

const form = ref<SplitRequest>(emptyForm())
const result = ref<SplitResponse | null>(null)
const busy = ref(false)
const error = ref('')

const activeNames = computed(() => props.productNames.filter(p => p.useYn === 'Y'))

watch(() => props.open, (v) => {
  if (v) { form.value = emptyForm(); result.value = null; error.value = '' }
})

// 입력이 바뀌면 지난 결과는 버린다 (옛 결과를 넣는 실수 방지)
watch(form, () => { result.value = null }, { deep: true })

function addRow () {
  form.value.rows.push(emptyRow())
}

async function calculate () {
  error.value = ''
  const rows = form.value.rows.filter(r => r.quantity !== null)
  if (rows.length === 0) { error.value = '규격별 수량을 한 줄 이상 넣으세요.'; return }
  if (form.value.runMinutes === null && (!form.value.startTime || !form.value.endTime)) {
    error.value = '시작·종료 시각 또는 가동시간(분)을 넣으세요.'
    return
  }
  busy.value = true
  try {
    const body: SplitRequest = {
      ...form.value,
      startTime: form.value.startTime || null,
      endTime: form.value.endTime || null,
      rows
    }
    result.value = await productionLogService.split(body)
  } catch (e) {
    error.value = e instanceof Error ? e.message : '계산에 실패했습니다.'
  } finally {
    busy.value = false
  }
}

function apply () {
  if (!result.value) { return }
  const runs: ResinRun[] = result.value.rows.map(r => ({
    runDate: props.runDate,
    startTime: hhmm(r.startTime) || null,
    endTime: hhmm(r.endTime) || null,
    productNameId: r.productNameId ?? null,
    widthMm: r.widthMm ?? null,
    lengthMm: r.lengthMm ?? null,
    thicknessMm: r.thicknessMm ?? null,
    code: r.code ?? null,
    densityStd: null,
    densityActual: null,
    speedStd: null,
    speedActual: null,
    // 배분 수량은 회차의 양품 매수로 넣는다 (불량은 직접 입력)
    goodQty: r.quantity !== null && r.quantity !== undefined ? Math.round(Number(r.quantity)) : null,
    badQty: null,
    mdiKg: r.mdiKg ?? null,
    polyolKg: r.polyolKg ?? null,
    cat1Kg: r.cat1Kg ?? null,
    cat2Kg: r.cat2Kg ?? null,
    pentaneKg: r.pentaneKg ?? null,
    nitrogenBar: r.nitrogenBar ?? null,
    waterKg: r.waterKg ?? null,
    tankTempMdi: null,
    tankTempPol: null,
    roomTempLaydown: null,
    roomTempBelt: null,
    roomTempMdi: null,
    roomTempPol: null,
    runType: 'MASS',
    lotNo: null
  }))
  emit('apply', runs)
}
</script>

<style scoped>
@import '@/assets/css/admin-common.css';
@import '@/assets/css/production-log.css';

.intro { margin: 0 0 12px; line-height: 1.6; }
.block-title { font-weight: 700; margin: 14px 0 8px; font-size: 0.9rem; }
.pl-grid.four { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.split-table { min-width: 560px; }
.add { margin-top: 8px; }
.err { color: #b91c1c; margin-top: 10px; white-space: pre-line; }
.hint small { line-height: 1.3; }

@media (max-width: 767px) {
  .pl-grid.four { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
