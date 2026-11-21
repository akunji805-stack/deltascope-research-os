import os
import csv
import random

def generate_curated_datasets(output_dir: str):
    os.makedirs(output_dir, exist_ok=True)
    
    # 1. Primary Golden Demo Dataset: Education, Digital Access & Economic Growth
    edu_csv_path = os.path.join(output_dir, "global_education_digital_economy_2000_2023.csv")
    
    countries = [
        {"code": "USA", "name": "United States", "region": "North America", "income": "High income", "base_gdp": 36000, "gdp_growth": 0.038, "base_edu": 5.2, "base_net": 43.1, "literacy": 99.0},
        {"code": "DEU", "name": "Germany", "region": "Europe & Central Asia", "income": "High income", "base_gdp": 24000, "gdp_growth": 0.035, "base_edu": 4.8, "base_net": 30.2, "literacy": 99.0},
        {"code": "GBR", "name": "United Kingdom", "region": "Europe & Central Asia", "income": "High income", "base_gdp": 28000, "gdp_growth": 0.032, "base_edu": 5.0, "base_net": 26.8, "literacy": 99.0},
        {"code": "JPN", "name": "Japan", "region": "East Asia & Pacific", "income": "High income", "base_gdp": 38000, "gdp_growth": 0.012, "base_edu": 3.6, "base_net": 30.0, "literacy": 99.0},
        {"code": "KOR", "name": "South Korea", "region": "East Asia & Pacific", "income": "High income", "base_gdp": 12000, "gdp_growth": 0.052, "base_edu": 4.5, "base_net": 44.7, "literacy": 98.8},
        {"code": "SGP", "name": "Singapore", "region": "East Asia & Pacific", "income": "High income", "base_gdp": 23000, "gdp_growth": 0.055, "base_edu": 3.2, "base_net": 36.0, "literacy": 97.5},
        
        {"code": "BGD", "name": "Bangladesh", "region": "South Asia", "income": "Lower middle income", "base_gdp": 418, "gdp_growth": 0.078, "base_edu": 1.9, "base_net": 0.15, "literacy": 47.5},
        {"code": "IND", "name": "India", "region": "South Asia", "income": "Lower middle income", "base_gdp": 443, "gdp_growth": 0.072, "base_edu": 3.8, "base_net": 0.53, "literacy": 61.0},
        {"code": "IDN", "name": "Indonesia", "region": "East Asia & Pacific", "income": "Upper middle income", "base_gdp": 780, "gdp_growth": 0.068, "base_edu": 2.8, "base_net": 0.93, "literacy": 90.4},
        {"code": "VNM", "name": "Vietnam", "region": "East Asia & Pacific", "income": "Lower middle income", "base_gdp": 390, "gdp_growth": 0.082, "base_edu": 3.6, "base_net": 0.25, "literacy": 92.5},
        {"code": "BRA", "name": "Brazil", "region": "Latin America & Caribbean", "income": "Upper middle income", "base_gdp": 3750, "gdp_growth": 0.041, "base_edu": 4.2, "base_net": 2.87, "literacy": 86.4},
        {"code": "MEX", "name": "Mexico", "region": "Latin America & Caribbean", "income": "Upper middle income", "base_gdp": 6800, "gdp_growth": 0.031, "base_edu": 4.9, "base_net": 5.08, "literacy": 91.0},
        {"code": "ZAF", "name": "South Africa", "region": "Sub-Saharan Africa", "income": "Upper middle income", "base_gdp": 3030, "gdp_growth": 0.032, "base_edu": 5.4, "base_net": 5.35, "literacy": 82.4},
        {"code": "KEN", "name": "Kenya", "region": "Sub-Saharan Africa", "income": "Lower middle income", "base_gdp": 410, "gdp_growth": 0.059, "base_edu": 5.1, "base_net": 0.32, "literacy": 73.6},
        {"code": "EGY", "name": "Egypt", "region": "Middle East & North Africa", "income": "Lower middle income", "base_gdp": 1450, "gdp_growth": 0.046, "base_edu": 4.6, "base_net": 0.64, "literacy": 66.4},
        {"code": "TUR", "name": "Turkey", "region": "Europe & Central Asia", "income": "Upper middle income", "base_gdp": 4310, "gdp_growth": 0.055, "base_edu": 2.6, "base_net": 3.76, "literacy": 85.1},
        {"code": "MYS", "name": "Malaysia", "region": "East Asia & Pacific", "income": "Upper middle income", "base_gdp": 4040, "gdp_growth": 0.051, "base_edu": 5.8, "base_net": 21.4, "literacy": 88.7},
        {"code": "COL", "name": "Colombia", "region": "Latin America & Caribbean", "income": "Upper middle income", "base_gdp": 2520, "gdp_growth": 0.042, "base_edu": 4.1, "base_net": 2.21, "literacy": 91.8},
        {"code": "NGA", "name": "Nigeria", "region": "Sub-Saharan Africa", "income": "Lower middle income", "base_gdp": 568, "gdp_growth": 0.054, "base_edu": 2.3, "base_net": 0.06, "literacy": 55.4},
        {"code": "PAK", "name": "Pakistan", "region": "South Asia", "income": "Lower middle income", "base_gdp": 535, "gdp_growth": 0.048, "base_edu": 2.0, "base_net": 0.13, "literacy": 44.0}
    ]
    
    random.seed(42)
    rows = []
    headers = [
        "country_code", "country_name", "region", "income_group", "year",
        "edu_expenditure_gdp_pct", "internet_users_pct", "gdp_per_capita_usd",
        "literacy_rate_pct", "school_enrollment_secondary_pct"
    ]
    
    for c in countries:
        cur_gdp = c["base_gdp"]
        cur_net = c["base_net"]
        cur_edu = c["base_edu"]
        cur_lit = c["literacy"]
        
        for yr in range(2000, 2024):
            t = yr - 2000
            shock = 1.0 + (random.uniform(-0.03, 0.04) if yr not in [2008, 2009, 2020] else -0.06)
            cur_gdp = cur_gdp * (1.0 + c["gdp_growth"]) * shock
            
            max_net = 96.0 if c["income"] == "High income" else 84.0
            cur_net = min(max_net, cur_net + (max_net - cur_net) * (0.08 + 0.003 * t) + random.uniform(-0.5, 0.8))
            cur_net = max(0.1, cur_net)
            
            cur_edu = max(1.5, min(7.5, cur_edu + random.uniform(-0.15, 0.18)))
            cur_lit = min(99.8, cur_lit + (99.8 - cur_lit) * 0.03 + random.uniform(-0.1, 0.2))
            
            base_sec = 85.0 if c["income"] == "High income" else (40.0 + t * 1.8)
            sec_enrollment = min(108.0, max(30.0, base_sec + cur_edu * 3.5 + random.uniform(-2.0, 2.5)))
            
            lit_val = round(cur_lit, 1)
            if random.random() < 0.08:
                lit_val = None
                
            rows.append({
                "country_code": c["code"],
                "country_name": c["name"],
                "region": c["region"],
                "income_group": c["income"],
                "year": yr,
                "edu_expenditure_gdp_pct": round(cur_edu, 2),
                "internet_users_pct": round(cur_net, 1),
                "gdp_per_capita_usd": round(cur_gdp, 0),
                "literacy_rate_pct": lit_val if lit_val is not None else "",
                "school_enrollment_secondary_pct": round(sec_enrollment, 1)
            })
            
    with open(edu_csv_path, mode="w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=headers)
        writer.writeheader()
        writer.writerows(rows)
        
    print(f"Generated curated dataset: {edu_csv_path} with {len(rows)} records.")
    
    # 2. Climate & Agricultural Productivity Dataset
    climate_csv_path = os.path.join(output_dir, "climate_agriculture_productivity_2005_2023.csv")
    climate_countries = [
        ("BGD", "Bangladesh", 2400, 26.5, 2900),
        ("IND", "India", 1080, 25.2, 3100),
        ("VNM", "Vietnam", 1850, 24.8, 5500),
        ("USA", "United States", 820, 12.5, 7800),
        ("BRA", "Brazil", 1750, 25.0, 4200),
        ("FRA", "France", 860, 11.8, 7200),
        ("NGA", "Nigeria", 1150, 27.2, 1600),
        ("EGY", "Egypt", 55, 22.8, 8600)
    ]
    climate_headers = [
        "country_code", "country_name", "year", "annual_rainfall_mm",
        "avg_temperature_celsius", "cereal_yield_kg_per_hectare",
        "fertilizer_consumption_kg_per_ha", "co2_emissions_metric_tons_per_capita"
    ]
    c_rows = []
    for code, name, base_rain, base_temp, base_yield in climate_countries:
        for yr in range(2005, 2024):
            t = yr - 2005
            rain = base_rain + random.uniform(-150, 150)
            temp = base_temp + 0.03 * t + random.uniform(-0.4, 0.4)
            fert = max(20.0, 80.0 + t * 4.5 + random.uniform(-5.0, 5.0))
            # Yield impacted positively by fertilizer, negatively by severe heat anomaly
            heat_penalty = max(0.0, (temp - base_temp - 0.4) * 200)
            yield_val = base_yield + t * 45 + (fert * 1.5) - heat_penalty + random.uniform(-80, 80)
            co2 = round(max(0.3, (12.0 if code == 'USA' else (5.5 if code == 'FRA' else 1.8)) + random.uniform(-0.2, 0.2)), 2)
            
            c_rows.append({
                "country_code": code,
                "country_name": name,
                "year": yr,
                "annual_rainfall_mm": round(rain, 1),
                "avg_temperature_celsius": round(temp, 2),
                "cereal_yield_kg_per_hectare": round(yield_val, 1),
                "fertilizer_consumption_kg_per_ha": round(fert, 1),
                "co2_emissions_metric_tons_per_capita": co2
            })
            
    with open(climate_csv_path, mode="w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=climate_headers)
        writer.writeheader()
        writer.writerows(c_rows)
        
    print(f"Generated curated dataset: {climate_csv_path} with {len(c_rows)} records.")
    return edu_csv_path, climate_csv_path

if __name__ == "__main__":
    generate_curated_datasets("C:\\Devpost Kairo project\\backend\\data\\curated")
