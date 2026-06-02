import streamlit as st
import pandas as pd
import numpy as np

# Title
st.title("GenAI Smart Data Analyzer")

st.write("Upload your dataset (CSV/Excel) to analyze")

# File uploader
file = st.file_uploader("Upload File", type=["csv", "xlsx"])

if file is not None:

    # Load data
    if file.name.endswith(".csv"):
        df = pd.read_csv(file)
    else:
        df = pd.read_excel(file)

    # Show data
    st.subheader("Dataset Preview")
    st.dataframe(df.head())

    # Basic info
    st.subheader("Dataset Info")
    st.write("Shape:", df.shape)

    # Columns
    st.write("Columns:", df.columns.tolist())

    # Statistical summary
    st.subheader("Statistical Summary")
    st.write(df.describe())

    # Missing values
    st.subheader("Missing Values")
    st.write(df.isnull().sum())

    # Select column for visualization
    st.subheader("Visualization")

    column = st.selectbox("Select column", df.columns)

    if df[column].dtype != "object":
        st.bar_chart(df[column])
        st.line_chart(df[column])
    else:
        st.write("Selected column is categorical")

    # Simple AI Insight (basic version)
    st.subheader("AI Generated Insight")

    if df.select_dtypes(include=np.number).shape[1] > 0:
        avg = df.select_dtypes(include=np.number).mean().mean()
        st.write(f"Average value across numeric columns is {avg:.2f}")

    # Download option
    st.subheader("Download Data")
    st.download_button(
        label="Download CSV",
        data=df.to_csv(index=False),
        file_name="processed_data.csv",
        mime="text/csv"
    )

else:
    st.info("Please upload a file to proceed")