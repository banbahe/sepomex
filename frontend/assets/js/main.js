const uri = 'http://localhost:8084/';
const componentSelect = document.getElementById('divClient');
const componentDownload = document.getElementById('btnDownload');
const txtReport = document.getElementById('txtReport');
const imgClient = document.getElementById('imgClient');

/**
 * Fetches the list of companies and populates the client selection dropdown.
 */
function fetchCompanies() {
    $.ajax({
        type: 'GET',
        url: uri + 'api/sepomex/company',
        beforeSend: function(xhr) {
            txtReport.value = '';
            imgClient.style.display = 'none';
            componentDownload.classList.remove('btn-primary');
        },
        error: function(request, status, error) {
            swal(`* Incidencia ${error}`);
        },
        dataType: 'json'
    }).done(function(data) {
        data.map(x => {
            let option = document.createElement('option');
            option.value = x.Id;
            option.text = x.Cliente;
            option.setAttribute('data-image', `./assets/images/${x.Images}`);
            componentSelect.appendChild(option);
        });
    });
}

/**
 * Fetches the report for a given company ID.
 * @param {string} id - The company ID.
 */
function fetchReport(id) {
    $.ajax({
        type: 'GET',
        url: `${uri}api/sepomex/report/${id}`,
        beforeSend: function(xhr) {
            txtReport.value = '';
        },
        error: function(request, status, error) {
            swal(`* Incidencia ${error}`);
        }
    }).done(function(data) {
        console.dir(data);
        txtReport.value = data;
        componentDownload.classList.add('btn-primary');
        componentDownload.text = 'Descargar';
        componentDownload.href = `${uri}api/sepomex/report/${id}`;
    });
}

/**
 * Handles the change event on the company selection dropdown.
 * @param {Event} event - The change event.
 */
function handleCompanyChange(event) {
    const selectedOption = event.target.selectedOptions[0];
    const source = selectedOption.getAttribute('data-image');
    const idItem = event.target.value;

    // Display image
    imgClient.style.display = 'inline';
    imgClient.src = source;

    // Fetch report
    fetchReport(idItem);
}

/**
 * Initializes the application by setting up event listeners and fetching initial data.
 */
function initialize() {
    // Set up event listener for company selection
    componentSelect.addEventListener('change', handleCompanyChange, true);
    
    // Initial data load
    fetchCompanies();
}

// Start the application
initialize();