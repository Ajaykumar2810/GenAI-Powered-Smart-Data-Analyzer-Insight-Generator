import React, { useState, useMemo } from 'react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { UploadCloud, FileSpreadsheet, Database, Columns, AlertCircle, Lightbulb, Download } from 'lucide-react';
import './App.css';

interface Dataset {
  headers: string[];
  rows: any[];
  fileName: string;
}

function App() {
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedColumn, setSelectedColumn] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);

  const processData = (data: any[], fileName: string) => {
    if (data.length === 0) return;
    
    // Extract headers from the first object or assume array of arrays
    let headers: string[] = [];
    let rows: any[] = [];
    
    if (Array.isArray(data[0])) {
      headers = data[0].map(String);
      rows = data.slice(1).map(row => {
        const obj: any = {};
        headers.forEach((h, i) => {
          obj[h] = row[i];
        });
        return obj;
      });
    } else {
      headers = Object.keys(data[0]);
      rows = data;
    }

    setDataset({ headers, rows, fileName });
    setSelectedColumn(headers[0]);
  };

  const handleFileUpload = (file: File) => {
    setLoading(true);
    const extension = file.name.split('.').pop()?.toLowerCase();

    if (extension === 'csv') {
      Papa.parse(file, {
        header: true,
        dynamicTyping: true,
        skipEmptyLines: true,
        complete: (results) => {
          processData(results.data, file.name);
          setLoading(false);
        },
        error: (error) => {
          console.error("Error parsing CSV:", error);
          setLoading(false);
        }
      });
    } else if (extension === 'xlsx' || extension === 'xls') {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[firstSheetName];
          const json = XLSX.utils.sheet_to_json(worksheet);
          processData(json, file.name);
        } catch (error) {
          console.error("Error parsing Excel:", error);
        } finally {
          setLoading(false);
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      alert("Unsupported file type. Please upload a CSV or Excel file.");
      setLoading(false);
    }
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => {
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFileUpload(e.target.files[0]);
    }
  };

  // Compute Statistics
  const stats = useMemo(() => {
    if (!dataset) return null;
    
    const rowCount = dataset.rows.length;
    const colCount = dataset.headers.length;
    
    // Missing values
    let totalMissing = 0;
    dataset.rows.forEach(row => {
      dataset.headers.forEach(header => {
        if (row[header] === null || row[header] === undefined || row[header] === '') {
          totalMissing++;
        }
      });
    });

    // AI Insight (Average of numeric columns)
    let numericCols = 0;
    let sumOfAverages = 0;

    dataset.headers.forEach(header => {
      let isNumeric = true;
      let colSum = 0;
      let validCount = 0;

      for (let i = 0; i < Math.min(100, rowCount); i++) {
        const val = dataset.rows[i][header];
        if (val !== null && val !== undefined && val !== '') {
          if (typeof val !== 'number') {
            isNumeric = false;
            break;
          }
          colSum += val;
          validCount++;
        }
      }

      if (isNumeric && validCount > 0) {
        numericCols++;
        sumOfAverages += (colSum / validCount);
      }
    });

    const aiInsight = numericCols > 0 
      ? `Average value across numeric columns is ${(sumOfAverages / numericCols).toFixed(2)}`
      : "No numeric columns found for aggregate insights.";

    return { rowCount, colCount, totalMissing, aiInsight };
  }, [dataset]);

  // Chart Data Preparation
  const chartData = useMemo(() => {
    if (!dataset || !selectedColumn) return [];
    
    // Check if numeric
    let isNumeric = false;
    for (let i = 0; i < Math.min(dataset.rows.length, 50); i++) {
      if (typeof dataset.rows[i]?.[selectedColumn] === 'number') {
         isNumeric = true;
         break;
      }
    }
    
    if (isNumeric) {
      // Just take the first 50 rows for visualization if numeric
      return dataset.rows.slice(0, 50).map((row, idx) => ({
        name: `Row ${idx + 1}`,
        value: row[selectedColumn] || 0
      }));
    } else {
      // Categorical: value counts
      const counts: Record<string, number> = {};
      dataset.rows.forEach(row => {
        const val = String(row[selectedColumn] || 'Unknown');
        counts[val] = (counts[val] || 0) + 1;
      });
      return Object.entries(counts)
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 20); // Top 20 categories
    }
  }, [dataset, selectedColumn]);

  const downloadProcessedCSV = () => {
    if (!dataset) return;
    const csv = Papa.unparse(dataset.rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', 'processed_data.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="app-container">
      <header className="header">
        <h1>GenAI Smart Data Analyzer</h1>
        <p>Upload your dataset (CSV/Excel) to analyze</p>
        {dataset && (
          <button 
            className="btn-primary" 
            style={{ marginTop: '1.5rem', background: 'rgba(255, 255, 255, 0.1)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
            onClick={() => window.open(window.location.href, '_blank')}
          >
            <UploadCloud size={20} /> Analyze Another File (New Window)
          </button>
        )}
      </header>

      {!dataset ? (
        <div 
          className={`upload-zone ${isDragging ? 'dragging' : ''}`}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          onClick={() => document.getElementById('file-upload')?.click()}
        >
          {loading ? (
            <UploadCloud size={48} className="upload-icon loading-spinner" />
          ) : (
            <UploadCloud size={48} className="upload-icon" />
          )}
          <div className="upload-text">
            {loading ? 'Processing file...' : 'Click or drag file to this area to upload'}
          </div>
          <div className="upload-subtext">Support for CSV and Excel files</div>
          <input 
            type="file" 
            id="file-upload" 
            accept=".csv, .xlsx, .xls" 
            style={{ display: 'none' }} 
            onChange={handleFileInput}
          />
        </div>
      ) : (
        <>
          {/* Stats Grid */}
          <div className="stats-grid">
            <div className="stat-card">
              <Database className="stat-icon" size={40} />
              <div className="stat-content">
                <h3>Shape (Rows)</h3>
                <p>{stats?.rowCount.toLocaleString()}</p>
              </div>
            </div>
            <div className="stat-card">
              <Columns className="stat-icon" size={40} />
              <div className="stat-content">
                <h3>Columns</h3>
                <p>{stats?.colCount.toLocaleString()}</p>
              </div>
            </div>
            <div className="stat-card">
              <AlertCircle className="stat-icon" size={40} />
              <div className="stat-content">
                <h3>Missing Values</h3>
                <p>{stats?.totalMissing.toLocaleString()}</p>
              </div>
            </div>
          </div>

          {/* AI Insight */}
          <div className="glass-card">
            <h2 className="section-title"><Lightbulb size={24} color="var(--success)" /> AI Generated Insight</h2>
            <div className="insight-box">
              {stats?.aiInsight}
            </div>
          </div>

          {/* Dataset Preview */}
          <div className="glass-card">
            <h2 className="section-title"><FileSpreadsheet size={24} /> Dataset Preview (Top 5 Rows)</h2>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    {dataset.headers.map((h, i) => <th key={i}>{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {dataset.rows.slice(0, 5).map((row, i) => (
                    <tr key={i}>
                      {dataset.headers.map((h, j) => (
                        <td key={j}>{String(row[h] !== null && row[h] !== undefined ? row[h] : 'NaN')}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Visualization */}
          <div className="glass-card">
            <h2 className="section-title">Data Visualization</h2>
            <div className="chart-controls">
              <label>Select Column: </label>
              <select 
                className="select-input" 
                value={selectedColumn} 
                onChange={(e) => setSelectedColumn(e.target.value)}
              >
                {dataset.headers.map((h, i) => (
                  <option key={i} value={h}>{h}</option>
                ))}
              </select>
            </div>
            
            {chartData.length > 0 ? (
              <>
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                      <XAxis dataKey="name" stroke="var(--text-secondary)" tick={{fill: 'var(--text-secondary)'}} />
                      <YAxis stroke="var(--text-secondary)" tick={{fill: 'var(--text-secondary)'}} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px' }}
                        itemStyle={{ color: 'var(--text-primary)' }}
                      />
                      <Bar dataKey="value" fill="var(--accent-color)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                      <XAxis dataKey="name" stroke="var(--text-secondary)" tick={{fill: 'var(--text-secondary)'}} />
                      <YAxis stroke="var(--text-secondary)" tick={{fill: 'var(--text-secondary)'}} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px' }}
                        itemStyle={{ color: 'var(--text-primary)' }}
                      />
                      <Line type="monotone" dataKey="value" stroke="#a855f7" strokeWidth={3} dot={{r: 4, fill: '#a855f7'}} activeDot={{r: 6}} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </>
            ) : (
              <p style={{ color: 'var(--text-secondary)' }}>No valid data to visualize for this column.</p>
            )}
          </div>

          {/* Download Section */}
          <div className="glass-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 className="section-title" style={{ marginBottom: '0.5rem' }}>Download Data</h2>
              <p style={{ color: 'var(--text-secondary)' }}>Export the processed dataset as CSV.</p>
            </div>
            <button className="btn-primary" onClick={downloadProcessedCSV}>
              <Download size={20} /> Download CSV
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default App;
