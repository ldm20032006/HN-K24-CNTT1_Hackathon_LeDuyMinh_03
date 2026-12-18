package com.fitslot.dto;

import com.fitslot.model.ClassCategory;

public class MonthlyReportCategoryDto {
  private final ClassCategory category;
  private final long checkedInCount;
  private final long cancelledCount;
  private final long revenue;

  public MonthlyReportCategoryDto(
      ClassCategory category, long checkedInCount, long cancelledCount, long revenue) {
    this.category = category;
    this.checkedInCount = checkedInCount;
    this.cancelledCount = cancelledCount;
    this.revenue = revenue;
  }

  public ClassCategory getCategory() {
    return category;
  }

  public long getCheckedInCount() {
    return checkedInCount;
  }

  public long getCancelledCount() {
    return cancelledCount;
  }

  public long getRevenue() {
    return revenue;
  }
}
