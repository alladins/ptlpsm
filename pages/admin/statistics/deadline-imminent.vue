<template>
  <div class="deadline-page">
    <PageHeader
      title="납품기한 임박 현황"
      description="납품이 끝나지 않은 납품요구 중 납품기한이 가까운 건과 이미 지난 건을 보여줍니다. 변경계약이 있으면 마지막 변경계약의 기한을 따릅니다. 줄을 누르면 납품완료 상세로 이동합니다."
      icon="chart"
      icon-color="orange"
    >
      <template #actions>
        <button class="btn-action" :disabled="loading" @click="handleSearch">
          <i v-if="loading" class="fas fa-spinner fa-spin" />
          <i v-else class="fas fa-search" />
          조회
        </button>
      </template>
    </PageHeader>

    <div class="content-section">
      <!-- 요약 카드 — 누르면 그 구분만 조회 -->
      <div class="stats-cards">
        <div class="stat-card clickable" :class="{ active: searchForm.type === 'IMMINENT' }" @click="selectType('IMMINENT')">
          <div class="stat-icon stat-icon--orange">
            <i class="fas fa-hourglass-half" />
          </div>
          <div class="stat-content">
            <h3>기한 {{ appliedDays }}일 이내</h3>
            <p>{{ formatNumber(summary.imminent) }}건</p>
          </div>
        </div>
        <div class="stat-card clickable" :class="{ active: searchForm.type === 'OVERDUE' }" @click="selectType('OVERDUE')">
          <div class="stat-icon stat-icon--red">
            <i class="fas fa-calendar-times" />
          </div>
          <div class="stat-content">
            <h3>기한 경과 (미완료)</h3>
            <p>{{ formatNumber(summary.overdue) }}건</p>
          </div>
        </div>
      </div>

      <!-- 검색 조건 -->
      <div class="search-section-compact">
        <div class="search-row-single">
          <div class="search-item">
            <label>구분:</label>
            <select v-model="searchForm.type" class="text-input" @change="handleSearch">
              <option value="">
                전체 (임박 + 경과)
              </option>
              <option value="IMMINENT">
                임박
              </option>
              <option value="OVERDUE">
                기한 경과
              </option>
            </select>
          </div>
          <div class="search-item">
            <label>임박 기준:</label>
            <select v-model.number="searchForm.days" class="text-input days-input" @change="handleSearch">
              <option v-for="d in dayOptions" :key="d" :value="d">
                {{ d }}일 이내
              </option>
            </select>
          </div>
          <div class="search-item search-keyword">
            <label>검색어:</label>
            <input
              v-model="searchForm.keyword"
              type="text"
              placeholder="사업명, 수요기관, 납품요구번호"
              class="keyword-input"
              @keyup.enter="handleSearch"
            >
          </div>
        </div>
      </div>

      <!-- 목록 -->
      <div class="table-section">
        <div class="table-header">
          <div class="table-info">
            <span>총 {{ totalElements }}개 중 {{ startIndex }}-{{ endIndex }}개 표시</span>
          </div>
          <div class="table-actions">
            <select v-model="pageSize" class="page-size-select" @change="handlePageSizeChange">
              <option :value="10">
                10개씩
              </option>
              <option :value="20">
                20개씩
              </option>
              <option :value="50">
                50개씩
              </option>
            </select>
          </div>
        </div>

        <div v-if="loading" class="loading-message">
          <i class="fas fa-spinner fa-spin" />
          <p>데이터를 불러오는 중...</p>
        </div>

        <div v-else class="table-container">
          <table class="data-table">
            <thead>
              <tr>
                <th style="width: 40px;">
                  No
                </th>
                <th style="width: 100px;">
                  남은 기한
                </th>
                <th style="width: 100px;">
                  납품기한
                </th>
                <th style="width: 180px;">
                  납품요구번호
                </th>
                <th style="width: 140px;">
                  수요기관
                </th>
                <th style="min-width: 200px;">
                  사업명
                </th>
                <th style="width: 80px;">
                  납품률
                </th>
                <th style="width: 120px;">
                  품목총액
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(row, index) in rows"
                :key="row.deliveryDoneId"
                class="table-row"
                title="납품완료 상세로 이동"
                @click="goToDeliveryDone(row.deliveryDoneId)"
              >
                <td>{{ startIndex + index }}</td>
                <td>
                  <span class="dday-badge" :class="ddayClass(row.daysLeft)">{{ ddayLabel(row.daysLeft) }}</span>
                </td>
                <td class="nowrap">
                  {{ row.deadlineDate }}
                </td>
                <td class="text-left nowrap">
                  {{ row.deliveryRequestNo }}
                </td>
                <td class="text-left cell-ellipsis">
                  {{ row.client }}
                </td>
                <td class="text-left cell-ellipsis">
                  {{ row.projectName }}
                </td>
                <td class="text-right">
                  {{ formatRate(row.deliveryCompletionRate) }}
                </td>
                <td class="text-right">
                  {{ row.itemTotalAmount != null ? formatNumber(row.itemTotalAmount) : '-' }}
                </td>
              </tr>
            </tbody>
          </table>

          <div v-if="rows.length === 0" class="no-data-message">
            <i class="fas fa-calendar-check" />
            <p>납품기한이 임박하거나 지난 납품요구가 없습니다.</p>
          </div>
        </div>

        <Pagination
          v-if="totalPages > 0"
          :current-page="currentPage"
          :total-pages="totalPages"
          :disabled="loading"
          @change="handlePageChange"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from '#imports'
import { orderService } from '~/services/order.service'
import type { DeadlineImminentRow, DeadlineImminentSummary } from '~/types/order'
import { formatNumber } from '~/utils/format'
import { ddayLabel, ddayClass, formatRate } from '~/utils/deadline'
import { useDataTable } from '~/composables/useDataTable'

definePageMeta({
  layout: 'admin',
  pageTitle: '납품기한 임박 현황'
})

const DEFAULT_DAYS = 30
const router = useRouter()

const searchForm = ref({
  type: '' as '' | 'IMMINENT' | 'OVERDUE',
  days: DEFAULT_DAYS,
  keyword: ''
})

// 임박 기준 선택지 — 직접 입력 대신 고르게 함 (2026-12-07 사용자 결정, 사업종료 직전 현황과 같은 방식)
const dayOptions = [7, 14, 30, 60, 90]

// 마지막 조회에 실제 적용된 임박 기준 일수 (요약 카드 표시용)
const appliedDays = ref(DEFAULT_DAYS)
const summary = ref<DeadlineImminentSummary>({ imminent: 0, overdue: 0 })

function resolveDays (): number {
  const n = Number(searchForm.value.days)
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : DEFAULT_DAYS
}

const {
  items: rows,
  loading,
  currentPage,
  totalPages,
  totalElements,
  pageSize,
  startIndex,
  endIndex,
  changePage,
  changePageSize,
  search
} = useDataTable<DeadlineImminentRow>({
  fetchFunction: async (params) => {
    const days = resolveDays()
    appliedDays.value = days
    const [list, sum] = await Promise.all([
      orderService.getDeadlineImminent({
        days,
        type: searchForm.value.type,
        keyword: searchForm.value.keyword,
        page: params.page || 0,
        size: params.size || 10
      }),
      orderService.getDeadlineImminentSummary(days)
    ])
    summary.value = sum
    return list
  },
  initialPageSize: 10
})

const handleSearch = () => {
  search()
}

const handlePageChange = (page: number) => {
  changePage(page)
}

const handlePageSizeChange = () => {
  changePageSize(pageSize.value)
}

// 요약 카드 클릭 — 같은 카드를 다시 누르면 전체로
const selectType = (type: 'IMMINENT' | 'OVERDUE') => {
  searchForm.value.type = searchForm.value.type === type ? '' : type
  search()
}

const goToDeliveryDone = (deliveryDoneId: number) => {
  router.push(`/admin/delivery-done/detail/${deliveryDoneId}`)
}

onMounted(() => {
  search()
})
</script>

<style scoped>
@import '@/assets/css/admin-common.css';
@import '@/assets/css/admin-tables.css';
@import '@/assets/css/admin-search.css';

.table-section {
  background: white;
  border-radius: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  overflow: hidden;
}

.days-input {
  width: 120px;
}

.stat-card.clickable {
  cursor: pointer;
  border: 2px solid transparent;
  transition: border-color 0.2s;
}

.stat-card.clickable.active {
  border-color: #dc2626;
}

.stat-icon--red {
  background: #fee2e2;
  color: #dc2626;
}

.data-table thead th {
  text-align: center;
  background: linear-gradient(to bottom, #f9fafb, #f3f4f6);
  color: #374151;
  font-weight: 600;
  border-bottom: 2px solid #e5e7eb;
}

.data-table tbody tr {
  transition: all 0.2s;
  cursor: pointer;
}

.data-table tbody tr:hover {
  background: #fef2f2;
}

.data-table tbody td {
  text-align: center;
}

.data-table tbody td.text-left {
  text-align: left;
}

.data-table tbody td.text-right {
  text-align: right;
  font-weight: 600;
  color: #1e40af;
}

.nowrap {
  white-space: nowrap;
}

.cell-ellipsis {
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* D-day 배지 — 경과(빨강) · 7일 이내(주황) · 그 외(노랑) */
.dday-badge {
  display: inline-block;
  min-width: 3.5rem;
  padding: 0.125rem 0.5rem;
  border-radius: 9999px;
  font-size: 0.75rem;
  font-weight: 700;
  white-space: nowrap;
}

.dday-overdue { background: #fee2e2; color: #b91c1c; }
.dday-urgent { background: #ffedd5; color: #c2410c; }
.dday-soon { background: #fef9c3; color: #a16207; }
</style>
