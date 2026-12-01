<!--
  생산일지 [설정] 탭 — 범주(생산 품명) / 결재선 (원료·불량 단가표는 12-01 부터 숨김)

  - 12-01: 생산일지(HISTORY)로 바뀌면서 «생산 품명»을 «범주»로 표기하고, 결재선은 HISTORY 1개만 보인다.
    원료·탱크·불량 단가표 칸은 지우지 않고 숨긴다(SHOW_LEGACY). BOARD·RESIN 결재선도 저장 시 그대로 보낸다.

  - 수정은 제조사 계정·시스템관리자만 (editable). 리드파워·조회전용은 보기만.
  - 품명·원료는 지우지 않고 «사용 안 함» 으로 둔다 (지난 일지가 참조하므로 서버도 지우지 않음).
  - 불량 단가표는 저장할 때 통째로 바뀐다.
  - 결재선에서 비운 단계는 건너뛴다 (예: 검토자 없음 → 제출하면 바로 확인 단계).
-->
<template>
  <div class="settings-tab">
    <p v-if="!editable" class="pl-muted readonly-note">
      <i class="fas fa-lock" /> 설정은 제조사 담당자(또는 시스템관리자)만 바꿀 수 있습니다. 여기서는 보기만 합니다.
    </p>
    <div v-if="loading" class="pl-empty"><i class="fas fa-spinner fa-spin" /> 불러오는 중…</div>
    <p v-if="error" class="err">{{ error }}</p>

    <template v-if="!loading && companyId">
      <!-- ───── 결재선 ───── -->
      <section class="pl-section">
        <div class="pl-section-title">
          <span>결재선 <span class="pl-muted">담당(작성자) → 검토 → 확인 → 승인</span></span>
          <button v-if="editable" type="button" class="pl-btn primary small" :disabled="saving === 'line'" @click="saveLines">
            <i v-if="saving === 'line'" class="fas fa-spinner fa-spin" /> 결재선 저장
          </button>
        </div>
        <p class="pl-muted sec-desc">
          비워 둔 단계는 건너뜁니다. 예) 검토자를 비우면 제출 즉시 «확인대기», 셋 다 비우면 제출 즉시 «승인완료».
          지정한 사람에게만 그 단계 버튼이 보입니다.
        </p>
        <div class="line-grid">
          <div v-for="line in visibleLines" :key="line.logType" class="line-card">
            <div class="line-title">{{ LOG_TYPE_LABELS[line.logType] }}</div>
            <label v-for="f in LINE_FIELDS" :key="f.key" class="pl-field">
              <span>{{ f.label }}</span>
              <select v-model="line[f.key]" class="pl-in text" :disabled="!editable">
                <option :value="null">(건너뜀)</option>
                <option v-for="u in users" :key="u.userId" :value="u.userId">{{ userLabel(u) }}</option>
                <option
                  v-if="line[f.key] !== null && !users.some(u => u.userId === line[f.key])"
                  :value="line[f.key]"
                >
                  {{ nameFor(line, f.key) || `사용자 #${line[f.key]}` }} (현재 후보 아님)
                </option>
              </select>
            </label>
          </div>
        </div>
        <p v-if="users.length === 0" class="pl-muted">결재선 후보(이 제조사의 사용 중 계정)가 없습니다.</p>
      </section>

      <!-- ───── 생산 품명 ───── -->
      <section class="pl-section">
        <div class="pl-section-title">
          <span>범주 <span class="pl-muted">생산일지 줄에서 고르는 범주(제품 종류)</span></span>
          <div v-if="editable" class="title-actions">
            <button type="button" class="pl-btn small" @click="addName"><i class="fas fa-plus" /> 범주 추가</button>
            <button type="button" class="pl-btn primary small" :disabled="saving === 'name'" @click="saveNames">
              <i v-if="saving === 'name'" class="fas fa-spinner fa-spin" /> 범주 저장
            </button>
          </div>
        </div>
        <div v-if="names.length === 0" class="pl-empty">등록된 범주가 없습니다. [범주 추가]로 «I D (몰탈심재)» 같은 범주를 넣으세요. 엑셀 올리기 때 없는 범주는 자동으로 추가됩니다.</div>
        <div v-else class="pl-table-wrap">
          <table class="pl-table set-table">
            <thead>
              <tr><th>순서</th><th>범주</th><th>사용</th><th v-if="editable" /></tr>
            </thead>
            <tbody>
              <tr v-for="(n, i) in names" :key="n.productNameId ?? `new-${i}`" :class="{ off: n.useYn === 'N' }">
                <td class="no">{{ i + 1 }}</td>
                <td class="w-lg"><input v-model="n.name" class="pl-in text" :readonly="!editable" placeholder="예: I D (몰탈심재)"></td>
                <td class="text-center">
                  <label class="use-toggle">
                    <input type="checkbox" :checked="n.useYn === 'Y'" :disabled="!editable" @change="n.useYn = ($event.target as HTMLInputElement).checked ? 'Y' : 'N'">
                    {{ n.useYn === 'Y' ? '사용' : '사용 안 함' }}
                  </label>
                </td>
                <td v-if="editable" class="row-actions">
                  <button type="button" class="pl-icon-btn up" :disabled="i === 0" aria-label="위로" @click="move(names, i, -1)"><i class="fas fa-arrow-up" /></button>
                  <button type="button" class="pl-icon-btn up" :disabled="i === names.length - 1" aria-label="아래로" @click="move(names, i, 1)"><i class="fas fa-arrow-down" /></button>
                  <button v-if="n.productNameId === null" type="button" class="pl-icon-btn" aria-label="삭제" @click="names.splice(i, 1)"><i class="fas fa-trash-alt" /></button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- ───── 원료 (12-01 숨김 — 코드 보존) ───── -->
      <section v-if="SHOW_LEGACY" class="pl-section">
        <div class="pl-section-title">
          <span>원료 <span class="pl-muted">원액 사용 내역(재고표)에 나오는 원료</span></span>
          <div v-if="editable" class="title-actions">
            <button type="button" class="pl-btn small" @click="addMaterial"><i class="fas fa-plus" /> 원료 추가</button>
            <button type="button" class="pl-btn primary small" :disabled="saving === 'material'" @click="saveMaterials">
              <i v-if="saving === 'material'" class="fas fa-spinner fa-spin" /> 원료 저장
            </button>
          </div>
        </div>
        <p class="pl-muted sec-desc">
          탱크 용량을 넣어야 «발주 필요» 알림이 동작합니다(탱크 실재고 ÷ 용량 ≤ 발주 기준%). 기본 원료의 사용량 계산 방식은 양식 수식이라 바꿀 수 없습니다.
        </p>
        <div class="pl-table-wrap">
          <table class="pl-table set-table">
            <thead>
              <tr>
                <th>순서</th>
                <th>원료</th>
                <th>당일 사용량 기준</th>
                <th>탱크 용량(ton)</th>
                <th>발주 기준(%)</th>
                <th>탱크 같이 씀</th>
                <th>사용</th>
                <th v-if="editable" />
              </tr>
            </thead>
            <tbody>
              <tr v-for="(m, i) in materials" :key="m.materialId ?? `new-${i}`" :class="{ off: m.useYn === 'N' }">
                <td class="no">{{ i + 1 }}</td>
                <td class="w-lg">
                  <input v-model="m.name" class="pl-in text" :readonly="!editable">
                  <div v-if="m.materialCode" class="pl-muted">기본 원료</div>
                </td>
                <td class="w-lg">
                  <select v-if="editable && !m.materialCode" v-model="m.usageSource" class="pl-in text">
                    <option v-for="(label, key) in USAGE_SOURCE_LABELS" :key="key" :value="key">{{ label }}</option>
                  </select>
                  <span v-else class="src">{{ USAGE_SOURCE_LABELS[m.usageSource] || m.usageSource }}</span>
                </td>
                <td class="w-sm"><ProductionNumInput v-model="m.tankCapacityTon" :readonly="!editable" label="탱크 용량" /></td>
                <td class="w-xs"><ProductionNumInput v-model="m.reorderRate" :readonly="!editable" label="발주 기준" /></td>
                <td class="w-md">
                  <select v-model="m.tankShareMaterialId" class="pl-in text" :disabled="!editable">
                    <option :value="null">-</option>
                    <option
                      v-for="o in materials.filter(x => x.materialId !== null && x.materialId !== m.materialId)"
                      :key="o.materialId!"
                      :value="o.materialId"
                    >{{ o.name }}</option>
                  </select>
                </td>
                <td class="text-center">
                  <label class="use-toggle">
                    <input type="checkbox" :checked="m.useYn === 'Y'" :disabled="!editable" @change="m.useYn = ($event.target as HTMLInputElement).checked ? 'Y' : 'N'">
                    {{ m.useYn === 'Y' ? '사용' : '사용 안 함' }}
                  </label>
                </td>
                <td v-if="editable" class="row-actions">
                  <button type="button" class="pl-icon-btn up" :disabled="i === 0" aria-label="위로" @click="move(materials, i, -1)"><i class="fas fa-arrow-up" /></button>
                  <button type="button" class="pl-icon-btn up" :disabled="i === materials.length - 1" aria-label="아래로" @click="move(materials, i, 1)"><i class="fas fa-arrow-down" /></button>
                  <button v-if="m.materialId === null" type="button" class="pl-icon-btn" aria-label="삭제" @click="materials.splice(i, 1)"><i class="fas fa-trash-alt" /></button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- ───── 불량 단가표 (12-01 숨김 — 코드 보존) ───── -->
      <section v-if="SHOW_LEGACY" class="pl-section">
        <div class="pl-section-title">
          <span>불량 단가표 <span class="pl-muted">불량 금액 = 불량㎡ × 단가</span></span>
          <div v-if="editable" class="title-actions">
            <button type="button" class="pl-btn small" @click="addPrice"><i class="fas fa-plus" /> 단가 추가</button>
            <button type="button" class="pl-btn primary small" :disabled="saving === 'price'" @click="savePrices">
              <i v-if="saving === 'price'" class="fas fa-spinner fa-spin" /> 단가표 저장
            </button>
          </div>
        </div>
        <p class="pl-muted sec-desc">
          같은 품명·생산일에 맞는 단가를 씁니다. 두께가 정확히 같은 단가가 먼저, 없으면 «전 두께» 단가. 종료일을 비우면 계속 적용됩니다.
        </p>
        <div v-if="prices.length === 0" class="pl-empty">등록된 단가가 없습니다. 단가가 없으면 불량 금액은 «-» 로 나옵니다.</div>
        <div v-else class="pl-table-wrap">
          <table class="pl-table set-table">
            <thead>
              <tr>
                <th>품명</th>
                <th>두께(mm)</th>
                <th>단가(원/㎡)</th>
                <th>시작일</th>
                <th>종료일</th>
                <th v-if="editable" />
              </tr>
            </thead>
            <tbody>
              <tr v-for="(p, i) in prices" :key="p.defectPriceId ?? `new-${i}`">
                <td class="w-lg">
                  <select v-model="p.productNameId" class="pl-in text" :disabled="!editable">
                    <option :value="null">선택</option>
                    <option v-for="n in savedNames" :key="n.productNameId!" :value="n.productNameId">{{ n.name }}</option>
                  </select>
                </td>
                <td class="w-sm"><ProductionNumInput v-model="p.thicknessMm" :readonly="!editable" placeholder="전 두께" label="두께" /></td>
                <td class="w-md"><ProductionNumInput v-model="p.pricePerM2" :readonly="!editable" label="단가" /></td>
                <td class="w-lg"><input v-model="p.validFrom" type="date" class="pl-in text" :readonly="!editable"></td>
                <td class="w-lg"><input v-model="p.validTo" type="date" class="pl-in text" :readonly="!editable"></td>
                <td v-if="editable" class="text-center">
                  <button type="button" class="pl-icon-btn" aria-label="삭제" @click="prices.splice(i, 1)"><i class="fas fa-trash-alt" /></button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ProductionNumInput from './ProductionNumInput.vue'
import { productionLogService, LOG_TYPE_LABELS, USAGE_SOURCE_LABELS } from '~/services/production-log.service'
import type { ApprovalLine, DefectPrice, ProductName, ProductionLogType, ProductionMaterial, UserOption } from '~/services/production-log.service'
import { getLocalDateString } from '~/utils/format'

interface Props {
  companyId: number | null
  editable?: boolean
}
const props = withDefaults(defineProps<Props>(), { editable: false })
const emit = defineEmits<{ saved: [what: 'line' | 'name' | 'material' | 'price'], message: [text: string, tone: 'ok' | 'error'], 'dirty-change': [dirty: boolean] }>()

/** 원료·탱크·불량 단가표 칸 표시 여부 — 12-01 생산일지(HISTORY) 전환으로 숨김. 다시 쓰면 true */
const SHOW_LEGACY = false

/** 화면에 보이는 결재선 종류 — 생산일지(HISTORY)만 */
const VISIBLE_LINE_TYPES: ProductionLogType[] = ['HISTORY']

type LineKey = 'reviewerUserId' | 'confirmerUserId' | 'approverUserId'
const LINE_FIELDS: { key: LineKey, label: string }[] = [
  { key: 'reviewerUserId', label: '검토' },
  { key: 'confirmerUserId', label: '확인' },
  { key: 'approverUserId', label: '승인' }
]

const loading = ref(false)
const error = ref('')
const saving = ref<'' | 'line' | 'name' | 'material' | 'price'>('')

const lines = ref<ApprovalLine[]>([])
const users = ref<UserOption[]>([])
const names = ref<ProductName[]>([])
const materials = ref<ProductionMaterial[]>([])
const prices = ref<DefectPrice[]>([])

/** 단가표에서 고를 수 있는 품명 = 저장된 품명 (새로 추가한 품명은 먼저 저장해야 id 가 생김) */
const visibleLines = computed(() => lines.value.filter(l => VISIBLE_LINE_TYPES.includes(l.logType)))

const savedNames = computed(() => names.value.filter(n => n.productNameId !== null))

function userLabel (u: UserOption): string {
  const extra = [u.position, u.department].filter(Boolean).join(' · ')
  return extra ? `${u.userName} (${extra})` : u.userName
}

function nameFor (line: ApprovalLine, key: LineKey): string | null | undefined {
  if (key === 'reviewerUserId') { return line.reviewerName }
  if (key === 'confirmerUserId') { return line.confirmerName }
  return line.approverName
}

function move<T> (list: T[], i: number, d: number) {
  const j = i + d
  if (j < 0 || j >= list.length) { return }
  const tmp = list[i]
  list[i] = list[j]
  list[j] = tmp
}

/** 결재선은 종류별 1개 — 숨긴 BOARD·RESIN 도 저장 시 그대로 보내 지워지지 않게 한다 */
function normalizeLines (list: ApprovalLine[]): ApprovalLine[] {
  const types: ProductionLogType[] = ['HISTORY', 'BOARD', 'RESIN']
  return types.map(t => list.find(l => l.logType === t) ?? {
    logType: t, reviewerUserId: null, confirmerUserId: null, approverUserId: null
  })
}

async function load () {
  if (!props.companyId) { return }
  loading.value = true
  error.value = ''
  try {
    const id = props.companyId
    const [l, u, n, m, p] = await Promise.all([
      productionLogService.getApprovalLines(id),
      productionLogService.getUsers(id),
      productionLogService.getProductNames(id),
      productionLogService.getMaterials(id),
      productionLogService.getDefectPrices(id)
    ])
    lines.value = normalizeLines(l || [])
    users.value = u || []
    names.value = n || []
    materials.value = m || []
    prices.value = p || []
    markClean()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '설정을 불러오지 못했습니다.'
  } finally {
    loading.value = false
  }
}

function addName () {
  names.value.push({ productNameId: null, name: '', sortOrder: null, useYn: 'Y' })
}

function addMaterial () {
  materials.value.push({
    materialId: null, materialCode: null, name: '', usageSource: 'MANUAL',
    tankCapacityTon: null, reorderRate: 45, tankShareMaterialId: null, sortOrder: null, useYn: 'Y'
  })
}

function addPrice () {
  prices.value.push({
    defectPriceId: null, productNameId: null, thicknessMm: null, pricePerM2: null,
    validFrom: getLocalDateString(), validTo: null
  })
}

async function run (what: 'line' | 'name' | 'material' | 'price', fn: () => Promise<void>, okText: string) {
  saving.value = what
  try {
    await fn()
    emit('message', okText, 'ok')
    emit('saved', what)
  } catch (e) {
    emit('message', e instanceof Error ? e.message : '저장에 실패했습니다.', 'error')
  } finally {
    saving.value = ''
  }
}

function saveLines () {
  return run('line', async () => {
    const res = await productionLogService.saveApprovalLines(props.companyId, lines.value.map(l => ({
      logType: l.logType,
      reviewerUserId: l.reviewerUserId,
      confirmerUserId: l.confirmerUserId,
      approverUserId: l.approverUserId
    })))
    lines.value = normalizeLines(res || [])
    markClean('line')
  }, '결재선을 저장했습니다.')
}

function saveNames () {
  const blank = names.value.findIndex(n => !n.name || !n.name.trim())
  if (blank >= 0) {
    emit('message', `${blank + 1}번 범주가 비어 있습니다. 이름을 넣거나 줄을 지우세요.`, 'error')
    return
  }
  return run('name', async () => {
    const res = await productionLogService.saveProductNames(props.companyId, names.value.map((n, i) => ({
      productNameId: n.productNameId, name: n.name.trim(), sortOrder: i + 1, useYn: n.useYn
    })))
    names.value = res || []
    markClean('name')
  }, '범주를 저장했습니다.')
}

function saveMaterials () {
  const blank = materials.value.findIndex(m => !m.name || !m.name.trim())
  if (blank >= 0) {
    emit('message', `${blank + 1}번 원료 이름이 비어 있습니다.`, 'error')
    return
  }
  const badRate = materials.value.findIndex(m => m.reorderRate !== null && (m.reorderRate < 0 || m.reorderRate > 100))
  if (badRate >= 0) {
    emit('message', `${badRate + 1}번 원료의 발주 기준은 0~100(%) 사이로 넣으세요.`, 'error')
    return
  }
  return run('material', async () => {
    const res = await productionLogService.saveMaterials(props.companyId, materials.value.map((m, i) => ({
      ...m, name: m.name.trim(), sortOrder: i + 1
    })))
    materials.value = res || []
    markClean('material')
  }, '원료 설정을 저장했습니다.')
}

function savePrices () {
  const bad = prices.value.findIndex(p => p.productNameId === null || p.pricePerM2 === null || !p.validFrom)
  if (bad >= 0) {
    emit('message', `${bad + 1}번 단가 줄에 품명·단가·시작일을 모두 넣으세요.`, 'error')
    return
  }
  const badRange = prices.value.findIndex(p => p.validTo && p.validFrom && p.validTo < p.validFrom)
  if (badRange >= 0) {
    emit('message', `${badRange + 1}번 단가 줄의 종료일이 시작일보다 빠릅니다.`, 'error')
    return
  }
  return run('price', async () => {
    const res = await productionLogService.saveDefectPrices(props.companyId, prices.value.map(p => ({
      defectPriceId: p.defectPriceId,
      productNameId: p.productNameId,
      thicknessMm: p.thicknessMm,
      pricePerM2: p.pricePerM2,
      validFrom: p.validFrom,
      validTo: p.validTo || null
    })))
    prices.value = res || []
    markClean('price')
  }, '불량 단가표를 저장했습니다.')
}

// ───────── 저장 안 한 변경 감지 — 화면이 탭 전환·제조사 변경·메뉴 이동 때 확인하도록 알려 준다 ─────────

type Section = 'line' | 'name' | 'material' | 'price'
const sectionJson = (s: Section): string => JSON.stringify(
  s === 'line' ? lines.value : s === 'name' ? names.value : s === 'material' ? materials.value : prices.value
)
const snapshots = ref<Record<Section, string>>({ line: '[]', name: '[]', material: '[]', price: '[]' })

/** 저장·불러오기 직후 기준값을 다시 잡는다 (section 없으면 전부) */
function markClean (section?: Section) {
  const all: Section[] = ['line', 'name', 'material', 'price']
  ;(section ? [section] : all).forEach((s) => { snapshots.value[s] = sectionJson(s) })
}

const dirty = computed(() => props.editable &&
  (['line', 'name', 'material', 'price'] as Section[]).some(s => sectionJson(s) !== snapshots.value[s]))

watch(dirty, v => emit('dirty-change', v), { immediate: true })

watch(() => props.companyId, () => { load() }, { immediate: true })

defineExpose({ load })
</script>

<style scoped>
@import '@/assets/css/admin-common.css';
@import '@/assets/css/production-log.css';

.readonly-note { margin: 0 0 12px; }
.err { color: #b91c1c; white-space: pre-line; }
.sec-desc { margin: -4px 0 10px; line-height: 1.6; }
.title-actions { display: flex; gap: 6px; flex-wrap: wrap; }
.line-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 12px;
}
.line-card {
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.line-title { font-weight: 700; }
.line-card .pl-in { min-height: 44px; }
.set-table { min-width: 520px; }
.set-table tr.off td { color: #9ca3af; }
.use-toggle { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; min-height: 36px; cursor: pointer; }
.use-toggle input { width: 18px; height: 18px; }
.row-actions { white-space: nowrap; }
.row-actions .pl-icon-btn + .pl-icon-btn { margin-left: 4px; }
.pl-icon-btn.up:hover { color: #2563eb; border-color: #93c5fd; }
.pl-icon-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.src { font-size: 0.8rem; color: #374151; }

/* 좁은 화면: 사용 체크 칸도 44px 터치 영역 */
@media (max-width: 767px) {
  .use-toggle { min-height: 44px; min-width: 44px; }
  .use-toggle input { width: 22px; height: 22px; }
}
</style>
